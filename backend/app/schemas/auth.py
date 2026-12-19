from pydantic import BaseModel, EmailStr, Field


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8)


class LoginResponse(BaseModel):
    access_token: str
    expires_in: int  # seconds


class RefreshResponse(BaseModel):
    access_token: str
    expires_in: int


class DeviceTokenRequest(BaseModel):
    device_id: str = Field(pattern=r"^[0-9a-f-]{36}$")
    api_key: str = Field(min_length=32)


class DeviceTokenResponse(BaseModel):
    access_token: str
    expires_in: int
