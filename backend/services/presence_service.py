"""
Real-Time Presence Tracking Service
Tracks online users, their status, and activity
"""

import structlog
from datetime import datetime, timezone
from typing import Dict, List, Optional, Set
from dataclasses import dataclass, asdict
from enum import Enum

logger = structlog.get_logger()


class UserStatus(Enum):
    """User presence status"""
    ONLINE = "online"
    AWAY = "away"
    OFFLINE = "offline"
    IDLE = "idle"


@dataclass
class PresenceInfo:
    """User presence information"""
    user_id: str
    email: str
    display_name: str
    role: str
    status: UserStatus
    last_seen: str
    joined_at: str
    activity: Optional[str] = None
    
    def to_dict(self):
        return {
            **asdict(self),
            "status": self.status.value,
        }


class PresenceService:
    """Manages real-time user presence"""
    
    def __init__(self):
        # Map user_id -> PresenceInfo
        self.users: Dict[str, PresenceInfo] = {}
        # Map role -> set of user_ids
        self.role_users: Dict[str, Set[str]] = {}
        # Map user_id -> set of watched user_ids
        self.watchers: Dict[str, Set[str]] = {}
        
    def user_joined(
        self,
        user_id: str,
        email: str,
        display_name: str,
        role: str
    ) -> PresenceInfo:
        """Register user as online"""
        now = datetime.now(timezone.utc).isoformat()
        presence = PresenceInfo(
            user_id=user_id,
            email=email,
            display_name=display_name,
            role=role,
            status=UserStatus.ONLINE,
            last_seen=now,
            joined_at=now,
        )
        
        self.users[user_id] = presence
        
        if role not in self.role_users:
            self.role_users[role] = set()
        self.role_users[role].add(user_id)
        
        logger.info(
            "User joined",
            user_id=user_id,
            email=email,
            role=role
        )
        
        return presence
    
    def user_left(self, user_id: str) -> Optional[PresenceInfo]:
        """Mark user as offline"""
        presence = self.users.pop(user_id, None)
        
        if presence:
            # Remove from role tracking
            if presence.role in self.role_users:
                self.role_users[presence.role].discard(user_id)
                
                # Clean up empty role entries
                if not self.role_users[presence.role]:
                    del self.role_users[presence.role]
            
            # Remove from watchers
            if user_id in self.watchers:
                del self.watchers[user_id]
            
            logger.info(
                "User left",
                user_id=user_id,
                email=presence.email
            )
        
        return presence
    
    def update_activity(self, user_id: str, activity: str) -> Optional[PresenceInfo]:
        """Update user's current activity"""
        presence = self.users.get(user_id)
        
        if presence:
            presence.activity = activity
            presence.last_seen = datetime.now(timezone.utc).isoformat()
            
            # Update status back to online if away/idle
            if presence.status in [UserStatus.AWAY, UserStatus.IDLE]:
                presence.status = UserStatus.ONLINE
            
            logger.debug(
                "Activity updated",
                user_id=user_id,
                activity=activity
            )
        
        return presence
    
    def set_away(self, user_id: str) -> Optional[PresenceInfo]:
        """Mark user as away"""
        presence = self.users.get(user_id)
        
        if presence:
            presence.status = UserStatus.AWAY
            presence.last_seen = datetime.now(timezone.utc).isoformat()
            logger.debug("User marked away", user_id=user_id)
        
        return presence
    
    def get_user_presence(self, user_id: str) -> Optional[PresenceInfo]:
        """Get presence info for a user"""
        return self.users.get(user_id)
    
    def get_role_presence(self, role: str) -> List[PresenceInfo]:
        """Get all online users in a role"""
        user_ids = self.role_users.get(role, set())
        return [self.users[uid] for uid in user_ids if uid in self.users]
    
    def get_all_presence(self) -> List[PresenceInfo]:
        """Get all online users"""
        return list(self.users.values())
    
    def get_presence_for_role(self, role: str) -> Dict[str, any]:
        """Get presence summary for a role"""
        users = self.get_role_presence(role)
        
        return {
            "role": role,
            "total_online": len(users),
            "users": [user.to_dict() for user in users],
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    
    def watch_user(self, watcher_id: str, watched_id: str):
        """Register watcher for a user's presence changes"""
        if watcher_id not in self.watchers:
            self.watchers[watcher_id] = set()
        
        self.watchers[watcher_id].add(watched_id)
        logger.debug(
            "Watch relationship created",
            watcher=watcher_id,
            watched=watched_id
        )
    
    def unwatch_user(self, watcher_id: str, watched_id: str):
        """Unregister watcher"""
        if watcher_id in self.watchers:
            self.watchers[watcher_id].discard(watched_id)
            
            if not self.watchers[watcher_id]:
                del self.watchers[watcher_id]
            
            logger.debug(
                "Watch relationship removed",
                watcher=watcher_id,
                watched=watched_id
            )
    
    def get_watchers(self, user_id: str) -> Set[str]:
        """Get all users watching a specific user"""
        watchers = set()
        for watcher_id, watched_ids in self.watchers.items():
            if user_id in watched_ids:
                watchers.add(watcher_id)
        return watchers
    
    def get_presence_statistics(self) -> Dict[str, any]:
        """Get overall presence statistics"""
        total_online = len(self.users)
        by_role = {}
        
        for role, user_ids in self.role_users.items():
            by_role[role] = len(user_ids)
        
        return {
            "total_online": total_online,
            "by_role": by_role,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }


# Global presence service instance
_presence_service = PresenceService()


def get_presence_service() -> PresenceService:
    """Get the global presence service"""
    return _presence_service
