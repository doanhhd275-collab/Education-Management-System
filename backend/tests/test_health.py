"""
tests/test_health.py — Kiểm thử Liveness (/healthz) và Readiness (/readyz).
"""
from sqlalchemy.exc import OperationalError

import app.api.health as health_module


def test_healthz_liveness_always_200_even_when_db_down(client, monkeypatch):
    """GET /healthz phải trả 200 OK tức thì mà không chạm vào DB."""
    def _boom(_db):
        raise OperationalError("SELECT 1", {}, Exception("DB offline"))

    monkeypatch.setattr(health_module, "probe_database", _boom)

    resp = client.get("/healthz")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}


def test_readyz_when_db_connected_returns_200(client):
    """GET /readyz trả 200 OK khi kết nối DB thực thi SELECT 1 thành công."""
    resp = client.get("/readyz")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ready", "database": "ok"}


def test_readyz_when_db_down_returns_503_without_leaking_secrets(client, monkeypatch):
    """GET /readyz trả 503 khi mất kết nối DB và tuyệt đối không lộ connection string."""
    sensitive_conn_str = "postgresql://ems_admin:UltraSecretDbPass999@db.internal:5432/hust_ems"

    def _broken_probe(_db):
        raise OperationalError(
            "SELECT 1",
            {},
            Exception(f"could not connect to server: {sensitive_conn_str}"),
        )

    monkeypatch.setattr(health_module, "probe_database", _broken_probe)

    resp = client.get("/readyz")
    assert resp.status_code == 503
    assert resp.json() == {"status": "not_ready", "database": "unavailable"}
    assert "UltraSecretDbPass999" not in resp.text
    assert "postgresql://" not in resp.text
