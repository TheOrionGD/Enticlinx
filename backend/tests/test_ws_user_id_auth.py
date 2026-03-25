import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from bson import ObjectId
from middleware.websocket_auth import (
    authenticate_with_user_id,
    authenticate_and_authorize_user_id_websocket,
    WebSocketAuthError,
    WebSocketCloseCode,
)

@pytest.mark.asyncio
async def test_authenticate_with_user_id_success():
    """Test successful user_id authentication."""
    user_id = str(ObjectId())
    mock_ws = MagicMock()
    mock_ws.query_params = {"user_id": user_id}
    mock_ws.client.host = "127.0.0.1"
    mock_ws.url.path = "/ws/clinician"
    
    mock_user = {
        "_id": ObjectId(user_id),
        "uid": "firebase-123",
        "role": "clinician",
        "is_active": True
    }
    
    with patch("middleware.websocket_auth.get_database", new_callable=AsyncMock) as mock_get_db:
        mock_db = AsyncMock()
        mock_db.users.find_one.return_value = mock_user
        mock_get_db.return_value = mock_db
        
        user = await authenticate_with_user_id(mock_ws, user_id=None)
        
        assert str(user["_id"]) == user_id
        assert user["role"] == "clinician"
        mock_db.users.find_one.assert_called_once_with({"_id": ObjectId(user_id)})

@pytest.mark.asyncio
async def test_authenticate_with_user_id_missing():
    """Test auth fails when user_id is missing."""
    mock_ws = MagicMock()
    mock_ws.query_params = {}
    mock_ws.client.host = "127.0.0.1"
    mock_ws.url.path = "/ws/clinician"
    
    with pytest.raises(WebSocketAuthError) as excinfo:
        await authenticate_with_user_id(mock_ws)
    
    assert excinfo.value.code == WebSocketCloseCode.AUTHENTICATION_REQUIRED

@pytest.mark.asyncio
async def test_authenticate_with_user_id_invalid_format():
    """Test auth fails when user_id format is invalid."""
    mock_ws = MagicMock()
    mock_ws.query_params = {"user_id": "not-an-objectid"}
    mock_ws.client.host = "127.0.0.1"
    mock_ws.url.path = "/ws/clinician"
    
    with pytest.raises(WebSocketAuthError) as excinfo:
        await authenticate_with_user_id(mock_ws)
    
    assert excinfo.value.code == WebSocketCloseCode.INVALID_TOKEN
    assert "Invalid User ID format" in excinfo.value.message

@pytest.mark.asyncio
async def test_authenticate_with_user_id_not_found():
    """Test auth fails when user is not found in DB."""
    user_id = str(ObjectId())
    mock_ws = MagicMock()
    mock_ws.query_params = {"user_id": user_id}
    
    with patch("middleware.websocket_auth.get_database", new_callable=AsyncMock) as mock_get_db:
        mock_db = AsyncMock()
        mock_db.users.find_one.return_value = None
        mock_get_db.return_value = mock_db
        
        with pytest.raises(WebSocketAuthError) as excinfo:
            await authenticate_with_user_id(mock_ws)
        
        assert excinfo.value.code == WebSocketCloseCode.INVALID_TOKEN
        assert "User not found" in excinfo.value.message

@pytest.mark.asyncio
async def test_authenticate_and_authorize_user_id_success():
    """Test combined auth and authorize success."""
    user_id = str(ObjectId())
    mock_ws = MagicMock()
    mock_ws.query_params = {"user_id": user_id}
    
    mock_user = {
        "_id": ObjectId(user_id),
        "role": "clinician",
        "is_active": True
    }
    
    with patch("middleware.websocket_auth.authenticate_with_user_id", new_callable=AsyncMock) as mock_auth:
        mock_auth.return_value = mock_user
        
        user = await authenticate_and_authorize_user_id_websocket(mock_ws, "clinician")
        assert user["role"] == "clinician"

@pytest.mark.asyncio
async def test_authenticate_and_authorize_role_mismatch():
    """Test auth fails when role doesn't match."""
    user_id = str(ObjectId())
    mock_ws = MagicMock()
    mock_ws.query_params = {"user_id": user_id}
    
    mock_user = {
        "_id": ObjectId(user_id),
        "role": "auditor",
        "is_active": True
    }
    
    with patch("middleware.websocket_auth.authenticate_with_user_id", new_callable=AsyncMock) as mock_auth:
        mock_auth.return_value = mock_user
        
        with pytest.raises(WebSocketAuthError) as excinfo:
            await authenticate_and_authorize_user_id_websocket(mock_ws, "clinician")
        
        assert excinfo.value.code == WebSocketCloseCode.ROLE_MISMATCH

@pytest.mark.asyncio
async def test_admin_override():
    """Test admin can access clinician channel."""
    user_id = str(ObjectId())
    mock_ws = MagicMock()
    mock_ws.query_params = {"user_id": user_id}
    
    mock_user = {
        "_id": ObjectId(user_id),
        "role": "admin",
        "is_active": True
    }
    
    with patch("middleware.websocket_auth.authenticate_with_user_id", new_callable=AsyncMock) as mock_auth:
        mock_auth.return_value = mock_user
        
        user = await authenticate_and_authorize_user_id_websocket(mock_ws, "clinician")
        assert user["role"] == "admin"
