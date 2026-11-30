// src/Components/ui/icons/DeliveryRiderIcon.jsx
//
// Delivery man icon: a rider in a helmet on a scooter, with a big delivery
// box on the back. Line icon (stroke = currentColor), drawn on a 24 x 24 grid.
//
//   DeliveryRiderIcon      lucide-style props: size, strokeWidth, color
//                          (main sidebar rail, next to the lucide icons)
//   DeliveryRiderSvgIcon   MUI SvgIcon: fontSize, sx, color
//                          (MUI menus, chips, avatars, pages)

import SvgIcon from "@mui/material/SvgIcon";

function RiderShapes() {
    return (
        <>
            {/* Wheels */}
            <circle cx="5.5" cy="18" r="2.5" />
            <circle cx="18.5" cy="18" r="2.5" />
            {/* Delivery box on the back */}
            <rect x="1.75" y="7.5" width="6.5" height="6" rx="1" />
            <path d="M5 13.5v2" />
            {/* Scooter body: seat, deck and front shield */}
            <path d="M3 15.5h7.5" />
            <path d="M8 18h5.5l2.5-5.5" />
            {/* Steering column and handlebar */}
            <path d="M18.5 18 16 6.5h2" />
            {/* Rider: helmet, back, arm to the handlebar, leg on the deck */}
            <circle cx="12.5" cy="3.75" r="2" />
            <path d="M12 5.75 10.5 11h3.5l1 4.5" />
            <path d="M11.5 7.5 16.3 8" />
        </>
    );
}

export default function DeliveryRiderIcon({ size = 24, strokeWidth = 2, color = "currentColor", className, style, title, ...rest }) {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className}
            style={style}
            role={title ? "img" : undefined}
            aria-hidden={title ? undefined : true}
            {...rest}
        >
            {title ? <title>{title}</title> : null}
            <RiderShapes />
        </svg>
    );
}

/** Same drawing as an MUI icon (fontSize="small", sx={{ fontSize: 34 }}...). */
export function DeliveryRiderSvgIcon({ sx, strokeWidth = 1.8, ...props }) {
    return (
        <SvgIcon
            viewBox="0 0 24 24"
            {...props}
            sx={[
                { fill: "none", stroke: "currentColor", strokeWidth, strokeLinecap: "round", strokeLinejoin: "round" },
                ...(Array.isArray(sx) ? sx : [sx]),
            ]}
        >
            <RiderShapes />
        </SvgIcon>
    );
}
