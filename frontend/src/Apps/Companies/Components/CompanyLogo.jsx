// src/Apps/Companies/Components/CompanyLogo.jsx
// The logo of a company, or its initials on a purple square.

import BusinessLogo from "../../../Components/Business/BusinessLogo";
import { COLOR } from "../companyFormat";

export default function CompanyLogo({ company, size = 48, sx }) {
    return <BusinessLogo item={company} color={COLOR} size={size} sx={sx} />;
}
