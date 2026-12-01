// Translations for the starter-kit screens (sign-in, sign-up, account settings), keyed by their
// English text so those files stay readable. The language comes from <html lang>, which the
// server sets from the signed-in user's preference (Vietnamese by default).
// MicroBiz's own screens use the keyed dictionary in i18n.ts instead.

const VI: Record<string, string> = {
    // auth
    'Log in': 'Đăng nhập',
    'Log in to your account': 'Đăng nhập vào tài khoản',
    'Enter your email and password below to log in':
        'Nhập email và mật khẩu để đăng nhập',
    'Email address': 'Địa chỉ email',
    Password: 'Mật khẩu',
    'Forgot your password?': 'Quên mật khẩu?',
    'Remember me': 'Ghi nhớ đăng nhập',
    "Don't have an account?": 'Chưa có tài khoản?',
    'Already have an account?': 'Đã có tài khoản?',
    'Sign up': 'Đăng ký',
    Register: 'Đăng ký',
    'Sign in with a passkey': 'Đăng nhập bằng passkey',
    'Or continue with email': 'Hoặc tiếp tục bằng email',
    'Create an account': 'Tạo tài khoản',
    'Create account': 'Tạo tài khoản',
    'Enter your details below to create your account':
        'Điền thông tin bên dưới để tạo tài khoản',
    Name: 'Họ và tên',
    'Full name': 'Họ và tên',
    'Confirm password': 'Xác nhận mật khẩu',
    'Forgot password': 'Quên mật khẩu',
    'Enter your email to receive a password reset link':
        'Nhập email để nhận link đặt lại mật khẩu',
    'Email password reset link': 'Gửi link đặt lại mật khẩu',
    'Or, return to': 'Hoặc quay lại',
    'log in': 'đăng nhập',
    'Reset password': 'Đặt lại mật khẩu',
    'Please enter your new password below': 'Nhập mật khẩu mới bên dưới',
    'Email verification': 'Xác minh email',
    'Please verify your email address by clicking on the link we just emailed to you.':
        'Vui lòng xác minh email bằng cách bấm vào link chúng tôi vừa gửi.',
    'A new verification link has been sent to the email address you provided during registration.':
        'Một link xác minh mới đã được gửi tới email bạn dùng khi đăng ký.',
    'Resend verification email': 'Gửi lại email xác minh',
    'Log out': 'Đăng xuất',
    'Confirm your password': 'Xác nhận mật khẩu',
    'This is a secure area of the application. Please confirm your password before continuing.':
        'Đây là khu vực bảo mật. Vui lòng xác nhận mật khẩu trước khi tiếp tục.',
    Confirm: 'Xác nhận',
    'Authentication code': 'Mã xác thực',
    'Enter the authentication code provided by your authenticator application.':
        'Nhập mã xác thực từ ứng dụng xác thực trên điện thoại.',
    'Recovery code': 'Mã khôi phục',
    'Please confirm access to your account by entering one of your emergency recovery codes.':
        'Xác nhận quyền truy cập bằng một trong các mã khôi phục khẩn cấp của bạn.',
    'login using a recovery code': 'đăng nhập bằng mã khôi phục',
    'login using an authentication code': 'đăng nhập bằng mã xác thực',
    'or you can': 'hoặc bạn có thể',
    Continue: 'Tiếp tục',
    Back: 'Quay lại',
    Cancel: 'Hủy',
    Save: 'Lưu',
    Saved: 'Đã lưu',

    // settings
    Settings: 'Cài đặt',
    'Manage your profile and account settings':
        'Quản lý hồ sơ và cài đặt tài khoản',
    Profile: 'Hồ sơ',
    'Profile settings': 'Cài đặt hồ sơ',
    'Profile information': 'Thông tin hồ sơ',
    'Update your name and email address': 'Cập nhật tên và địa chỉ email',
    'Your email address is unverified.': 'Email của bạn chưa được xác minh.',
    'Click here to resend the verification email.':
        'Bấm vào đây để gửi lại email xác minh.',
    'A new verification link has been sent to your email address.':
        'Một link xác minh mới đã được gửi tới email của bạn.',
    Security: 'Bảo mật',
    'Security settings': 'Cài đặt bảo mật',
    'Update password': 'Đổi mật khẩu',
    'Ensure your account is using a long, random password to stay secure':
        'Dùng mật khẩu dài, ngẫu nhiên để giữ tài khoản an toàn',
    'Current password': 'Mật khẩu hiện tại',
    'New password': 'Mật khẩu mới',
    'Save password': 'Lưu mật khẩu',
    Appearance: 'Giao diện',
    'Appearance settings': 'Cài đặt giao diện',
    'Update the appearance settings for your account':
        'Tùy chỉnh giao diện cho tài khoản của bạn',
    Light: 'Sáng',
    Dark: 'Tối',
    System: 'Theo hệ thống',
    'Delete account': 'Xóa tài khoản',
    'Delete your account and all of its resources':
        'Xóa tài khoản và toàn bộ dữ liệu liên quan',
    Warning: 'Cảnh báo',
    'Please proceed with caution, this cannot be undone.':
        'Hãy cẩn thận, thao tác này không thể hoàn tác.',
    'Are you sure you want to delete your account?':
        'Bạn có chắc muốn xóa tài khoản?',
    'Once your account is deleted, all of its resources and data will also be permanently deleted. Please enter your password to confirm you would like to permanently delete your account.':
        'Khi tài khoản bị xóa, toàn bộ dữ liệu liên quan cũng bị xóa vĩnh viễn. Nhập mật khẩu để xác nhận bạn muốn xóa tài khoản.',

    // two-factor & passkeys
    'Two-factor authentication': 'Xác thực hai lớp',
    'Manage your two-factor authentication settings':
        'Quản lý xác thực hai lớp',
    'Two-factor authentication enabled': 'Đã bật xác thực hai lớp',
    'Enable two-factor authentication': 'Bật xác thực hai lớp',
    'Enable 2FA': 'Bật 2FA',
    'Disable 2FA': 'Tắt 2FA',
    Enabled: 'Đã bật',
    Disabled: 'Đã tắt',
    'Continue setup': 'Tiếp tục thiết lập',
    'Verify authentication code': 'Xác minh mã xác thực',
    'or, enter the code manually': 'hoặc nhập mã thủ công',
    'Enter recovery code': 'Nhập mã khôi phục',
    'Recovery codes': 'Mã khôi phục',
    '2FA recovery codes': 'Mã khôi phục 2FA',
    'View recovery codes': 'Xem mã khôi phục',
    'Hide recovery codes': 'Ẩn mã khôi phục',
    'Regenerate codes': 'Tạo lại mã',
    'Loading recovery codes': 'Đang tải mã khôi phục',
    'Scan the QR code or enter the setup key in your authenticator app':
        'Quét mã QR hoặc nhập khóa thiết lập vào ứng dụng xác thực',
    'Enter the 6-digit code from your authenticator app':
        'Nhập mã 6 số từ ứng dụng xác thực',
    'When you enable two-factor authentication, you will be prompted for a secure pin during login. This pin can be retrieved from a TOTP-supported application on your phone.':
        'Khi bật xác thực hai lớp, mỗi lần đăng nhập bạn sẽ được hỏi một mã bảo mật. Mã này lấy từ ứng dụng xác thực (TOTP) trên điện thoại.',
    'You will be prompted for a secure, random pin during login, which you can retrieve from the TOTP-supported application on your phone.':
        'Mỗi lần đăng nhập bạn sẽ được hỏi một mã bảo mật ngẫu nhiên, lấy từ ứng dụng xác thực (TOTP) trên điện thoại.',
    'Recovery codes let you regain access if you lose your 2FA device. Store them in a secure password manager.':
        'Mã khôi phục giúp bạn vào lại tài khoản nếu mất thiết bị 2FA. Hãy lưu chúng ở nơi an toàn, ví dụ trình quản lý mật khẩu.',
    'Each recovery code can be used once to access your account and will be removed after use. If you need more, click':
        'Mỗi mã khôi phục chỉ dùng được một lần và sẽ bị xóa sau khi dùng. Nếu cần thêm, bấm',
    Passkeys: 'Passkey',
    'Manage your passkeys for passwordless sign-in':
        'Quản lý passkey để đăng nhập không cần mật khẩu',
    'Add a passkey to sign in without a password':
        'Thêm passkey để đăng nhập không cần mật khẩu',
    'Add passkey': 'Thêm passkey',
    'Passkeys are not supported in this browser.':
        'Trình duyệt này không hỗ trợ passkey.',
    'A name helps you identify this passkey later.':
        'Đặt tên để sau này dễ nhận ra passkey này.',
    'e.g., MacBook Pro, iPhone': 'VD: MacBook Pro, iPhone',
    'Passkey name': 'Tên passkey',
    Remove: 'Gỡ bỏ',
    'Remove passkey': 'Gỡ passkey',
    'No passkeys yet': 'Chưa có passkey nào',
    'Last used': 'Dùng gần nhất',
    'Never used': 'Chưa dùng',
    Added: 'Đã thêm',

    'Two-factor authentication is now enabled. Scan the QR code or enter the setup key in your authenticator app.':
        'Đã bật xác thực hai lớp. Quét mã QR hoặc nhập khóa thiết lập vào ứng dụng xác thực.',
    'To finish enabling two-factor authentication, scan the QR code or enter the setup key in your authenticator app':
        'Để hoàn tất, quét mã QR hoặc nhập khóa thiết lập vào ứng dụng xác thực',
    Close: 'Đóng',
    'Click here to re-send the verification email.':
        'Bấm vào đây để gửi lại email xác minh.',
    'above.': 'ở trên.',
    'You will no longer be able to use this passkey to sign in.':
        'Bạn sẽ không thể dùng passkey này để đăng nhập nữa.',

    // language
    Language: 'Ngôn ngữ',
    'Choose the language used across MicroBiz':
        'Chọn ngôn ngữ hiển thị trong MicroBiz',
};

export function currentLocale(): 'vi' | 'en' {
    if (typeof document === 'undefined') return 'vi';
    return document.documentElement.lang.toLowerCase().startsWith('en')
        ? 'en'
        : 'vi';
}

/** Translate an English UI string from the starter-kit screens. Unknown strings stay English. */
export function tr(en: string | null | undefined): string {
    if (!en) return '';
    return currentLocale() === 'vi' ? (VI[en] ?? en) : en;
}
