"""Optional live HTTP adapters to sibling FDE modules. Fail-open to local seed."""

from __future__ import annotations

from dataclasses import dataclass, field

import httpx

from app.config import get_settings


@dataclass
class SiblingContext:
    source: str
    available: bool
    summary: str
    payload: dict = field(default_factory=dict)


def fetch_en101_part(part_number: str) -> SiblingContext:
    settings = get_settings()
    if not settings.en101_base_url.strip():
        return SiblingContext("EN-101", False, "EN-101 adapter offline; using seeded part master.")
    result = _get_json(
        "EN-101",
        f"{settings.en101_base_url.rstrip('/')}/api/parts",
        fallback="EN-101 unreachable; using seeded part master.",
    )
    if not result.available:
        return result
    remote_parts = result.payload.get("data", result.payload)
    matched = None
    if isinstance(remote_parts, list):
        matched = next(
            (
                item
                for item in remote_parts
                if isinstance(item, dict) and item.get("part_number") == part_number
            ),
            None,
        )
    if matched is None:
        return SiblingContext(
            "EN-101",
            True,
            f"EN-101 live, but {part_number} was not in the remote part master.",
            {"requested_part": part_number, "remote": remote_parts},
        )
    revision = matched.get("current_revision") or matched.get("revision") or ""
    summary = f"EN-101 live part master loaded for {part_number}"
    if revision:
        summary = f"{summary} Rev {revision}."
    else:
        summary = f"{summary}."
    return SiblingContext("EN-101", True, summary, {"requested_part": part_number, "part": matched})


def fetch_qa101_plan(part_number: str) -> SiblingContext:
    settings = get_settings()
    if not settings.qa101_base_url.strip():
        return SiblingContext("QA-101", False, "QA-101 adapter offline; using seeded drawing/control-plan status.")
    return _get_json(
        "QA-101",
        f"{settings.qa101_base_url.rstrip('/')}/api/health",
        fallback="QA-101 unreachable; using seeded drawing/control-plan status.",
        extra={"requested_part": part_number},
    )


def fetch_qa102_ncr(part_number: str) -> SiblingContext:
    settings = get_settings()
    if not settings.qa102_base_url.strip():
        return SiblingContext("QA-102", False, "QA-102 adapter offline; using seeded NCR/scrap history.")
    return _get_json(
        "QA-102",
        f"{settings.qa102_base_url.rstrip('/')}/api/parts",
        fallback="QA-102 unreachable; using seeded NCR/scrap history.",
        extra={"requested_part": part_number},
    )


def collect_sibling_context(part_number: str) -> list[SiblingContext]:
    return [
        fetch_en101_part(part_number),
        fetch_qa101_plan(part_number),
        fetch_qa102_ncr(part_number),
    ]


def sibling_status() -> dict[str, dict[str, str | bool]]:
    settings = get_settings()
    probes = {
        "EN-101": settings.en101_base_url,
        "QA-101": settings.qa101_base_url,
        "QA-102": settings.qa102_base_url,
    }
    status: dict[str, dict[str, str | bool]] = {}
    for name, base in probes.items():
        if not base.strip():
            status[name] = {"configured": False, "reachable": False, "mode": "offline-seed"}
            continue
        health_path = "/api/health" if name != "QA-102" else "/api/parts"
        result = _get_json(name, f"{base.rstrip('/')}{health_path}", fallback=f"{name} unreachable")
        status[name] = {
            "configured": True,
            "reachable": result.available,
            "mode": "live" if result.available else "fail-open-seed",
        }
    return status


def _get_json(source: str, url: str, fallback: str, extra: dict | None = None) -> SiblingContext:
    settings = get_settings()
    try:
        with httpx.Client(timeout=settings.sibling_timeout_seconds) as client:
            response = client.get(url)
            response.raise_for_status()
            payload = response.json()
            if extra:
                payload = {"remote": payload, **extra}
            return SiblingContext(source, True, f"{source} live context loaded.", payload if isinstance(payload, dict) else {"data": payload})
    except (httpx.HTTPError, ValueError):
        return SiblingContext(source, False, fallback)
