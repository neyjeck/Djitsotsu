export * as auth from './auth/auth.generated'
export * as core from './core/core.generated'

export {
  AUTH_PACKAGE_NAME,
  AUTH_SERVICE_NAME,
  AuthServiceControllerMethods,
  type AuthServiceClient,
  type AuthServiceController,
  type ForgotPasswordRequest,
  type ForgotPasswordResponse,
  type LoginRequest,
  type LoginResponse,
  type LogoutRequest,
  type LogoutResponse,
  type RefreshRequest,
  type RegisterRequest,
  type RegisterResponse,
  type ResetPasswordRequest,
  type SendOtpRequest,
  type SendOtpResponse,
  type SocialLoginRequest,
  type ValidateRequest,
  type ValidateResponse,
  type VerifyOtpRequest,
} from './auth/auth.generated'

export {
  CORE_PACKAGE_NAME,
  CORE_SERVICE_NAME,
  CoreServiceControllerMethods,
  type CoreServiceClient,
  type CoreServiceController,
  type CreateServerRequest,
  type PermissionRequest,
  type PermissionResponse,
  type ServerResponse,
} from './core/core.generated'
