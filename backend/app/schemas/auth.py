from pydantic import BaseModel, ConfigDict, EmailStr, Field


class RegisterRequest(BaseModel):
    """Payload for registering a new user account."""

    name: str = Field(..., min_length=1, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8)


class LoginRequest(BaseModel):
    """Payload for authenticating an existing user."""

    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    """JWT access token response returned after successful authentication."""

    access_token: str
    token_type: str = "bearer"

    model_config = ConfigDict(from_attributes=True)


class UserResponse(BaseModel):
    """Public user representation excluding any password hash."""

    id: int
    name: str
    email: EmailStr

    model_config = ConfigDict(from_attributes=True)
