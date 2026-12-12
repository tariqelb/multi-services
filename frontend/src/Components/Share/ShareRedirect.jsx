// src/Components/Share/ShareRedirect.jsx
// /s/:type/:id opened by the site itself (no backend rewrite): go to the page.
import { Navigate, useParams } from "react-router-dom";
import { sharedPagePath } from "./shareLinks";

export default function ShareRedirect() {
    const { type, id } = useParams();
    return <Navigate to={sharedPagePath(type, id)} replace />;
}
