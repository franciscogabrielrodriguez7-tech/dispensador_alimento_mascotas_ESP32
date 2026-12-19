from datetime import datetime
from pydantic import BaseModel, EmailStr, Field


class UserResponse(BaseModel):
    model_config = {"from_attributes": True}

    user_id: str
    email: EmailStr
    display_name: str
    created_at: datetime


class UserPatch(BaseModel):
    display_name: str | None = Field(default=None, min_length=1, max_length=100)


class UserCreate(BaseModel):
    """Used internally for seeding / testing; not exposed as a public endpoint in v1."""
    email: EmailStr
    display_name: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=8)
