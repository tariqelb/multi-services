
import loginBackground from "../../assets/Login_backgound.jpeg";
import AuthForm from "./AuthForm";
import LoginFooter from "./LoginFooter";
import LoginLanguageSwitcher from "../language/LoginLanguageSwitcher";

import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { activeFormAction } from "../../redux/actions/activeFormAction";
import { getDiscoverContent } from "../Info/discoverContent";

function Login() {
    const { t, i18n } = useTranslation();
    const dispatch = useDispatch();
    const [searchParams] = useSearchParams();
    const discover = getDiscoverContent(i18n.resolvedLanguage || i18n.language);

    // /login?form=signup opens the sign up form (links of the Services page).
    const wantedForm = searchParams.get("form");
    useEffect(() => {
        if (wantedForm === "signup" || wantedForm === "login") dispatch(activeFormAction(wantedForm));
    }, [wantedForm, dispatch]);

    return (
        <div
            className="flex min-h-screen w-full flex-col bg-cover bg-center bg-no-repeat"
            style={{ backgroundImage: `url(${loginBackground})` }}
        >
            <div className="relative flex w-full flex-1 flex-col items-center gap-6 px-4 py-6 pt-20 sm:px-6 md:flex-row md:items-start md:justify-center md:gap-8 md:px-8 md:py-12 md:pt-20 lg:justify-around lg:px-12 lg:py-16 lg:pt-20">
                {/* Language Switcher */}
                {/* <div className="absolute right-4 top-4 z-20 sm:right-6 md:right-8">
                    <LoginLanguageSwitcher />
                </div> */}
                <div className="absolute right-4 top-4 z-50 flex items-center justify-center rounded-xl border border-white/60 bg-white/80 p-2 shadow-lg backdrop-blur-md sm:right-6 sm:top-6 md:right-8">
                    <LoginLanguageSwitcher />
                </div>

                {/* Welcome section */}
                <div className="flex w-full min-w-0 max-w-xl items-start justify-start overflow-hidden rounded-2xl bg-white/50 p-3 shadow-lg sm:p-5 md:mt-8 md:w-1/2 md:p-4 lg:mt-12 lg:p-6">
                    <p className="m-0 flex w-full min-w-0 flex-col items-start p-0 text-start text-lg font-bold text-black sm:text-xl lg:text-2xl">

                        <span className="m-1 rounded-2xl border bg-white/70 p-3 opacity-0 animate-[fadeInUp_0.6s_ease-out_0.2s_forwards] sm:m-2 sm:p-5">
                            {t("login.welcome")}
                        </span>

                        <span className="m-1 rounded-2xl border bg-white/60 p-3 opacity-0 animate-[fadeInUp_0.6s_ease-out_0.8s_forwards] sm:m-2 sm:p-4">
                            {t("login.findHouse")}
                        </span>

                        <span className="m-1 rounded-2xl border bg-white/60 p-3 opacity-0 animate-[fadeInUp_0.6s_ease-out_1.4s_forwards] sm:m-2 sm:p-4">
                            {t("login.bookTransport")}
                        </span>

                        <span className="m-1 rounded-2xl border bg-white/60 p-3 opacity-0 animate-[fadeInUp_0.6s_ease-out_2.0s_forwards] sm:m-2 sm:p-4">
                            {t("login.getWorker")}
                        </span>

                        <span className="m-1 rounded-2xl border bg-white/60 p-3 opacity-0 animate-[fadeInUp_0.6s_ease-out_2.6s_forwards] sm:m-2 sm:p-4">
                            {t("login.andMore")}
                        </span>

                        <span className="m-1 rounded-2xl border bg-white/50 p-3 opacity-0 animate-[fadeInUp_0.6s_ease-out_3.2s_forwards] sm:m-2 sm:p-4">
                            {t("login.magic")}
                        </span>

                        {/* Visitors can look around before creating an account. */}
                        <Link
                            to="/services"
                            className="m-1 inline-flex items-center gap-2 rounded-2xl bg-[#0B2E5C] px-4 py-3 text-base font-bold text-white no-underline opacity-0 shadow-lg transition hover:bg-[#14539a] animate-[fadeInUp_0.6s_ease-out_3.6s_forwards] sm:m-2 sm:text-lg"
                        >
                            {discover.loginFooter.discover}
                            <span aria-hidden="true" className="rtl:-scale-x-100">→</span>
                        </Link>

                    </p>
                </div>

                {/* Login / Signup / Email Verification */}
                <div className="flex w-full min-w-0 max-w-md items-start justify-center overflow-hidden rounded-2xl border-2 border-white/50 bg-white/80 p-0 shadow-lg md:mt-8 md:w-1/2 lg:mt-12">
                    <AuthForm />
                </div>
            </div>

            <LoginFooter />
        </div>
    );
}

export default Login;
