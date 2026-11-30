// src/Components/Profile/Summary/useMyProfile.js
//
// The signed-in user for the "My profile" pages (My account, Daily worker):
// the redux profile, loaded once, whatever the reducer shape.

import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";

import { getProfile } from "../../../redux/actions/profile/profileAction";

const userIdOf = (user) => user?._id || user?.id || user?.userId || null;

/** The signed-in user (both reducer shapes: { firstName } and { user: {...} }). */
export function useMyProfile() {
    const dispatch = useDispatch();
    const state = useSelector((root) => root.profile ?? {});
    const authUser = useSelector((root) => root.auth?.user);
    const loginUser = useSelector((root) => root.loginForm?.user);

    useEffect(() => {
        dispatch(getProfile());
    }, [dispatch]);

    const profile = state.user || state.profile || state;
    const userId = userIdOf(profile) || userIdOf(authUser) || userIdOf(loginUser);
    return { profile: { ...profile, _id: userId || profile?._id }, userId, loading: Boolean(state.loading), error: state.error || "" };
}

export const fullNameOf = (user) => [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim();
