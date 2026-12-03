import pytest
from httpx import AsyncClient, ASGITransport
from main import app
from core.config import settings

@pytest.mark.asyncio
async def test_health():
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test"
    ) as ac:
        response = await ac.get(f"{settings.API_PREFIX}/health")
        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert "data" in data

@pytest.mark.asyncio
async def test_metrics():
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test"
    ) as ac:
        response = await ac.get(f"{settings.API_PREFIX}/health/metrics")
        assert response.status_code == 200

@pytest.mark.asyncio
async def test_auth_me():
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test"
    ) as ac:
        response = await ac.get(f"{settings.API_PREFIX}/auth/me")
        assert response.status_code in [200, 401]
