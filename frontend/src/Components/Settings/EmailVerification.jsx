
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import axiosInstance from "../../api/axiosInstance";
import { activeFormAction } from "../../redux/actions/activeFormAction";
import { resetSignupForm } from "../../redux/actions/signupAction";

function EmailVerification() {
    const { t } = useTranslation();
    const dispatch = useDispatch();

    const email = useSelector((state) => state.signup.email);

    const [code, setCode] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [loading, setLoading] = useState(false);
    const [resending, setResending] = useState(false);

    const handleCodeChange = (event) => {
        const value = event.target.value.replace(/\D/g, "").slice(0, 6);

        setCode(value);
        setError("");
    };

    const handleVerify = async (event) => {
        event.preventDefault();

        setError("");
        setSuccess("");

        if (code.length !== 6) {
            setError(t("auth.verifyEmail.pleaseEnterTheComplete6digit", "Please enter the complete 6-digit verification code."));
            return;
        }

        setLoading(true);

        try {
            const response = await axiosInstance.post(
                "/auth/verify-email",
                {
                    email: email.trim().toLowerCase(),
                    code,
                }
            );

            setSuccess(
                response.data.message ||
                t("auth.verifyEmail.yourEmailHasBeenSuccessfully", "Your email has been successfully verified.")
            );

            dispatch(resetSignupForm());
            dispatch(activeFormAction("login"));
        } catch (error) {
            setError(
                error.response?.data?.message ||
                t("auth.verifyEmail.verificationFailedPleaseCheckYour", "Verification failed. Please check your code and try again.")
            );
        } finally {
            setLoading(false);
        }
    };

    const handleResendCode = async () => {
        setError("");
        setSuccess("");
        setResending(true);

        try {
            const response = await axiosInstance.post(
                "/auth/resend-code",
                {
                    email: email.trim().toLowerCase(),
                }
            );

            setCode("");

            setSuccess(
                response.data.message ||
                t("auth.verifyEmail.aNewVerificationCodeHas", "A new verification code has been sent to your email.")
            );
        } catch (error) {
            setError(
                error.response?.data?.message ||
                t("auth.verifyEmail.unableToResendTheVerification", "Unable to resend the verification code.")
            );
        } finally {
            setResending(false);
        }
    };

    return (
        <div className="m-0 w-full min-w-0 max-w-full rounded-2xl p-5 sm:p-8 md:p-10 lg:p-15">

            <h2 className="mb-3 text-center text-2xl font-bold text-black">
                {t("auth.verifyEmail.verifyYourEmail", "Verify your email")}
            </h2>

            <p className="mb-6 text-center text-sm text-slate-600 dark:text-slate-300">
                {t("auth.verifyEmail.weSentA6digitVerification", "We sent a 6-digit verification code to:")}
                <span className="mt-1 block break-all font-semibold text-black">
                    {email}
                </span>
            </p>

            <form
                onSubmit={handleVerify}
                className="flex w-full flex-col gap-4"
            >
                <div className="flex flex-col gap-2">
                    <label
                        htmlFor="verificationCode"
                        className="text-sm font-semibold text-slate-700 dark:text-slate-300"
                    >
                        {t("auth.verifyEmail.verificationCode", "Verification code")}
                    </label>

                    <input
                        id="verificationCode"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        placeholder={t("auth.verifyEmail.enter6digitCode", "Enter 6-digit code")}
                        value={code}
                        onChange={handleCodeChange}
                        maxLength={6}
                        required
                        className="h-14 w-full rounded-[10px] border border-slate-600 bg-white px-4 text-center text-2xl font-bold tracking-[0.5em] text-black outline-none transition-colors focus:border-blue-600 dark:bg-slate-900"
                    />

                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        {t("auth.verifyEmail.theVerificationCodeExpiresAfter", "The verification code expires after 10 minutes.")}
                    </p>
                </div>

                {error && (
                    <p
                        role="alert"
                        className="break-words text-sm text-red-600"
                    >
                        {error}
                    </p>
                )}

                {success && (
                    <p
                        role="status"
                        className="break-words text-sm text-green-700"
                    >
                        {success}
                    </p>
                )}

                <button
                    type="submit"
                    disabled={loading || code.length !== 6}
                    className="h-13 w-full rounded-[10px] bg-blue-600 text-base font-bold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {loading ? t("auth.verifyEmail.verifying", "Verifying...") : t("auth.verifyEmail.verifyEmail", "Verify email")}
                </button>
            </form>

            <div className="mt-5 text-center">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                    {t("auth.verifyEmail.didntReceiveTheCode", "Didn't receive the code?")}
                </p>

                <button
                    type="button"
                    onClick={handleResendCode}
                    disabled={resending}
                    className="mt-2 font-semibold text-blue-600 hover:underline disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {resending ? t("auth.verifyEmail.sending", "Sending...") : t("auth.verifyEmail.resendVerificationCode", "Resend verification code")}
                </button>
            </div>

            <div className="mt-5 text-center">
                <button
                    type="button"
                    onClick={() => dispatch(activeFormAction("signup"))}
                    className="text-sm text-slate-600 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                >
                    {t("auth.verifyEmail.backToSignup", "Back to signup")}
                </button>
            </div>
        </div>
    );
}

export default EmailVerification;
