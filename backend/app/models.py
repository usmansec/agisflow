from typing import Literal

from pydantic import BaseModel, EmailStr, Field, SecretStr, ValidationInfo, field_validator

Role = Literal["student", "tester", "engineer"]


class Signup(BaseModel):
    username: str = Field(pattern=r"^[A-Za-z0-9_]{3,20}$")
    email: EmailStr
    password: SecretStr
    confirm_password: SecretStr
    role: Role = "student"

    @field_validator("password")
    @classmethod
    def check_strength(cls, value: SecretStr) -> SecretStr:
        password = value.get_secret_value()
        if len(password) < 8 or not any(c.isalpha() for c in password) or not any(c.isdigit() for c in password):
            raise ValueError("Use at least 8 characters including a letter and a number.")
        return value

    @field_validator("confirm_password")
    @classmethod
    def check_match(cls, value: SecretStr, info: ValidationInfo) -> SecretStr:
        if "password" in info.data and value != info.data["password"]:
            raise ValueError("Passwords must match.")
        return value


class Login(BaseModel):
    username: str
    password: SecretStr


class User(BaseModel):
    id: int
    username: str
    email: EmailStr
    role: Role
