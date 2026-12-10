#!/usr/bin/env python3
"""
Neethi - Python 3.11 Deterministic Sri Lankan Legal & RAG Helper Engine.
Reads a single JSON payload from stdin and writes structured JSON to stdout.
Uses Python standard library only so it runs cleanly in minimal runtimes.
"""
import calendar
import datetime
import json
import re
import sys


def add_calendar_months(start_date: datetime.date, months: int) -> datetime.date:
    month = start_date.month - 1 + months
    year = start_date.year + month // 12
    month = month % 12 + 1
    day = min(start_date.day, calendar.monthrange(year, month)[1])
    return datetime.date(year, month, day)


def next_working_day(d: datetime.date) -> datetime.date:
    while d.weekday() >= 5:  # Saturday=5, Sunday=6
        d += datetime.timedelta(days=1)
    return d


def add_court_working_days(start_date: datetime.date, working_days: int) -> datetime.date:
    # Excludes intervening Sundays (CPC s.754 practice also skips weekends/holidays)
    d = start_date
    counted = 0
    while counted < working_days:
        d += datetime.timedelta(days=1)
        if d.weekday() != 6:  # Exclude Sundays
            counted += 1
    return next_working_day(d)


def compute_prescription_audit(payload: dict) -> dict:
    category = payload.get("category", "written_contract")
    accrual_str = payload.get("accrualDate") or datetime.date.today().isoformat()
    hrcsl_days = int(payload.get("hrcslPausedDays") or 0)
    sec461_notice_str = payload.get("sec461NoticeDate") or ""
    today = datetime.date.today()

    try:
        accrual = datetime.date.fromisoformat(accrual_str[:10])
    except ValueError:
        accrual = today

    rules = {
        "land_mortgage": ("Prescription Ordinance (Cap. 68) ss. 3 & 5", "10 Years", 120, 0),
        "written_contract": ("Prescription Ordinance (Cap. 68) s. 6", "6 Years", 72, 0),
        "unwritten_debt": ("Prescription Ordinance (Cap. 68) s. 7", "3 Years", 36, 0),
        "delict_tort": ("Prescription Ordinance (Cap. 68) s. 9", "2 Years", 24, 0),
        "fundamental_rights": ("1978 Constitution Art. 126(2) & HRCSL Act s. 13(1)", "1 Calendar Month (+ HRCSL pause)", 1, 0),
        "labour_tribunal": ("Industrial Disputes Act (Cap. 131) s. 31B(7)", "6 Months", 6, 0),
        "civil_appeal_notice": ("Civil Procedure Code s. 754(4)", "14 Days (Excl. Sundays/Holidays)", 0, 14),
        "civil_appeal_petition": ("Civil Procedure Code s. 755", "60 Days", 0, 60),
        "criminal_appeal": ("Code of Criminal Procedure Act s. 331", "14 Days", 0, 14),
        "sc_special_leave": ("Supreme Court Rules 1990", "42 Days (6 Weeks)", 0, 42),
    }

    statute_ref, label, months, days = rules.get(
        category, ("Prescription Ordinance (Cap. 68) s. 6", "6 Years", 72, 0)
    )

    if category == "civil_appeal_notice":
        expiry = add_court_working_days(accrual, 14)
    elif months > 0:
        expiry = add_calendar_months(accrual, months)
        if category == "fundamental_rights":
            if hrcsl_days > 0:
                expiry += datetime.timedelta(days=hrcsl_days)
            expiry = next_working_day(expiry)
    else:
        expiry = next_working_day(accrual + datetime.timedelta(days=days))

    days_remaining = (expiry - today).days
    if days_remaining < 0:
        status = "expired"
    elif days_remaining <= 14:
        status = "critical"
    elif days_remaining <= 45:
        status = "approaching"
    else:
        status = "safe"

    sec461_earliest = ""
    if sec461_notice_str:
        try:
            notice_dt = datetime.date.fromisoformat(sec461_notice_str[:10])
            # Strictly 1 full calendar month + 1 clear day (e.g., Mar 15 -> Apr 16)
            earliest = add_calendar_months(notice_dt, 1) + datetime.timedelta(days=1)
            sec461_earliest = next_working_day(earliest).isoformat()
        except ValueError:
            sec461_earliest = ""

    return {
        "statuteRef": statute_ref,
        "periodLabel": label,
        "accrualDate": accrual.isoformat(),
        "expiryDate": expiry.isoformat(),
        "daysRemaining": days_remaining,
        "status": status,
        "sec461EarliestFilingDate": sec461_earliest,
    }


def compute_jurisdiction_engine(payload: dict) -> dict:
    category = payload.get("legalCategory", "civil")
    claim_lkr = int(payload.get("claimValueLkr") or 0)
    province = (payload.get("province") or "Western").strip()
    suing_state = bool(payload.get("suingState", False))
    urgent_injunction = bool(payload.get("urgentInjunction", False))
    is_liquid_claim = bool(payload.get("isLiquidClaim", False))
    is_quazi_muslim = bool(payload.get("isMuslimMatrimonial", False))
    is_ip_or_company = bool(payload.get("isIpOrCompany", False))
    chc_threshold = int(payload.get("chcThresholdLkr") or 50000000)

    forum_code = "DC"
    forum_name = "District Court"
    track = "Regular Procedure (Plaint - CPC Part I)"
    warnings = []
    mandatory_checks = []

    if category == "fr":
        forum_code = "SC_FR"
        forum_name = "Supreme Court of Sri Lanka (Colombo)"
        track = "Constitutional Petition & Rule 44(1)(a) Verifying Affidavit"
        mandatory_checks.append("Strict 1 Calendar Month limit (Art. 126(2)) or HRCSL s.13(1) receipt.")
        mandatory_checks.append("Name the Attorney General as Mandatory Respondent (Art. 134(1) & Rule 44(1)(b)).")
    elif category == "writ":
        forum_code = "CA_WRIT"
        forum_name = "Court of Appeal (Art. 140) / Provincial High Court (Art. 154P)"
        track = "Extraordinary Writ Petition + Affidavit + Motion to Support"
        mandatory_checks.append("Verify exhaustion of alternative statutory remedies & absence of laches.")
        mandatory_checks.append("Mandatory Attorney General Joinder under Article 134(1).")
    elif category == "labour":
        forum_code = "LT"
        forum_name = "Labour Tribunal (IDA s.31B)"
        track = "Form A Application + Statement of Claim (Zero Stamp Duty / No Proxy)"
        mandatory_checks.append("Verify 6-month termination time-bar (IDA s.31B(7)) and s.48 Workman status.")
    elif category == "criminal":
        forum_code = "MC"
        forum_name = "Magistrate's Court (Summary / Non-Summary Ch. XV) or High Court"
        track = "B-Report Scrutiny / Bail Motion (Bail Act s.14/21) or HC Indictment"
        mandatory_checks.append("Verify 24-hour Magistrate production rule (Art. 13(2)) & Special Act HC bail triggers.")
    elif category == "appellate":
        forum_code = "CA"
        forum_name = "High Court of Civil Appeals (CAHC) / Court of Appeal / Supreme Court"
        track = "14-Day Notice of Appeal (CPC s.754) + 60-Day Petition + Fresh Appellate Proxy"
        mandatory_checks.append("Attach Certified Judgment/Decree & verify Fresh Appellate Proxy.")
    elif category == "family":
        if is_quazi_muslim:
            forum_code = "QUAZI"
            forum_name = "Quazi Court (Muslim Marriage & Divorce Act)"
            track = "Exclusive MMDA Quazi Procedure (District Court jurisdiction ousted)"
            warnings.append("Ordinary District Court lacks jurisdiction over Muslim matrimonial causes.")
        else:
            forum_code = "DC"
            forum_name = "District Court / Family Court (CPC Ch. XLII) - MC for Maintenance/PDVA"
            track = "Matrimonial Plaint (General / Kandyan / Thesawalamai) + Pendente Lite (s.614)"
            mandatory_checks.append("Attach Marriage & Child Birth Certificates; screen PDVA No. 34/2005 IPO in MC.")
    elif category == "commercial_ip" or is_ip_or_company:
        if is_ip_or_company or (claim_lkr > chc_threshold and province.lower() == "western"):
            forum_code = "CHC"
            forum_name = "Commercial High Court of the Western Province (Colombo)"
            track = (
                "Companies Act Summary Petition / IP Act s.170 Ex-Parte Track"
                if is_ip_or_company
                else f"Regular Commercial Plaint (Claim > LKR {chc_threshold:,})"
            )
            mandatory_checks.append("Attach certified eROC Form 1/20 & Board Resolution or NIPO Certificates.")
        else:
            forum_code = "DC" if claim_lkr > 2000000 else "SCC"
            forum_name = "District Court" if claim_lkr > 2000000 else "Small Claims Court"
            track = "Regular Plaint" if claim_lkr > 2000000 else "Small Claims Procedure (Act No. 33 of 2022)"
            warnings.append(
                f"General commercial claims <= LKR {chc_threshold:,} or outside Western Province go to District / Small Claims Court."
            )
    else:
        # Regular Civil / Land / Financial
        if claim_lkr > 0 and claim_lkr <= 2000000 and not is_liquid_claim and not urgent_injunction:
            forum_code = "SCC"
            forum_name = "Small Claims Court (Judicature Amendment Act No. 34 of 2022)"
            track = "Fast-Track Small Claims Procedure (Act No. 33 of 2022)"
        elif is_liquid_claim:
            forum_code = "DC"
            forum_name = "District Court (Summary Liquid Procedure)"
            track = "Chapter LIII CPC (ss. 703-711) - Original Liquid Instrument within 1 Year"
        else:
            forum_code = "DC"
            forum_name = "District Court (Unlimited Civil & Exclusive Land/Partition/Testamentary)"
            track = "Regular Procedure (Plaint Form 1 - CPC Part I)"
            if 2000000 < claim_lkr <= 2350000:
                warnings.append("Tactical Option: Abandon excess over LKR 2,000,000 to access fast-track Small Claims Court.")

    adr_gate = "exempt_or_voluntary"
    if category in ("civil", "commercial_ip") and claim_lkr > 0 and claim_lkr <= 1000000 and not urgent_injunction:
        adr_gate = "mandatory_community_mediation"
        mandatory_checks.append(
            "MANDATORY Mediation Boards Act No. 72 of 1988 (<= LKR 1,000,000): Obtain Certificate of Non-Settlement before registry filing (lawyers barred inside CMB)."
        )
    elif category in ("civil", "commercial_ip") and claim_lkr > 1000000:
        adr_gate = "commercial_mediation_advisable"
        mandatory_checks.append(
            "Screen Mediation (Civil & Commercial Disputes) Act No. 13 of 2026: Unreasonable refusal triggers Sec. 11 adverse costs."
        )

    if suing_state:
        mandatory_checks.append(
            "MANDATORY CPC s. 461 Notice: Deliver 1 full calendar month written notice to Attorney General / Public Officer before filing Plaint (Day 29 filing = fatal)."
        )

    if urgent_injunction:
        mandatory_checks.append(
            "Ex-Parte Enjoining Order Track (CPC s.662): Enforce Uberrima Fides Full Disclosure + Sworn Undertaking as to Damages."
        )

    return {
        "forumCode": forum_code,
        "forumName": forum_name,
        "proceduralTrack": track,
        "adrGate": adr_gate,
        "mandatoryChecks": mandatory_checks,
        "warnings": warnings,
    }


def compute_stamp_budget(payload: dict) -> dict:
    claim_lkr = max(0, int(payload.get("claimValueLkr") or 0))
    forum_code = payload.get("forumCode", "DC")
    defendants = max(1, int(payload.get("defendantsCount") or 1))
    non_resident = bool(payload.get("nonResidentPlaintiff", False))
    substituted_service = bool(payload.get("substitutedServiceNeeded", False))

    if forum_code in ("LT", "MC", "SC_FR"):
        stamp_duty = 0 if forum_code in ("LT", "MC") else 1500
    else:
        # Tiered illustrative Stamp Duty estimate under Act No. 43 of 1982 & Provincial Statutes
        if claim_lkr <= 500000:
            stamp_duty = 2500
        elif claim_lkr <= 2000000:
            stamp_duty = 5500
        elif claim_lkr <= 20000000:
            stamp_duty = 18000
        else:
            stamp_duty = min(75000, int(claim_lkr * 0.0012))

    fiscal_batta = defendants * 1500
    newspaper_ad_cost = 24000 if substituted_service else 0
    security_costs_estimate = 45000 if non_resident else 0

    return {
        "stampDutyLkr": stamp_duty,
        "fiscalBattaLkr": fiscal_batta,
        "substitutedServiceLkr": newspaper_ad_cost,
        "securityForCostsEstimateLkr": security_costs_estimate,
        "totalEstimatedDisbursementLkr": stamp_duty + fiscal_batta + newspaper_ad_cost + security_costs_estimate,
        "tenDocumentCapRule": "Under Stamp Duty Act schedules, stamp duty caps at 10 primary documents per filing phase once threshold is satisfied; use State Bank Certificate for high-value ad valorem stamps and cancel adhesive stamps by signature/date across face.",
    }


def chunk_text(payload: dict) -> dict:
    text = (payload.get("text") or "").strip()
    max_chars = max(300, min(1800, int(payload.get("maxChars") or 900)))
    if not text:
        return {"chunks": []}

    paragraphs = [p.strip() for p in re.split(r"\n\s*\n+", text) if p.strip()]
    chunks = []
    current = ""
    idx = 0

    for para in paragraphs:
        if len(current) + len(para) + 2 <= max_chars:
            current = f"{current}\n\n{para}".strip()
        else:
            if current:
                words = sorted(set(re.findall(r"[A-Za-z0-9\u0D80-\u0DFF\u0B80-\u0BFF]{3,}", current.lower())))[:18]
                chunks.append({"chunkIndex": idx, "content": current, "keywords": " ".join(words)})
                idx += 1
            current = para[:max_chars]

    if current:
        words = sorted(set(re.findall(r"[A-Za-z0-9\u0D80-\u0DFF\u0B80-\u0BFF]{3,}", current.lower())))[:18]
        chunks.append({"chunkIndex": idx, "content": current, "keywords": " ".join(words)})

    return {"chunks": chunks}


def main():
    raw = sys.stdin.read()
    try:
        data = json.loads(raw) if raw.strip() else {}
    except json.JSONDecodeError as exc:
        print(json.dumps({"error": f"Invalid JSON input: {exc}"}))
        sys.exit(1)

    action = data.get("action", "")
    payload = data.get("payload", {})

    if action == "prescription_audit":
        result = compute_prescription_audit(payload)
    elif action == "jurisdiction_engine":
        result = compute_jurisdiction_engine(payload)
    elif action == "stamp_budget":
        result = compute_stamp_budget(payload)
    elif action == "chunk_text":
        result = chunk_text(payload)
    else:
        print(json.dumps({"error": f"Unknown action: {action}"}))
        sys.exit(1)

    print(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    main()
