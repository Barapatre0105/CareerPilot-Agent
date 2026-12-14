import { Camera, User } from "lucide-react";

const SIZE_CLASSES = {
  sm: "h-10 w-10 text-xs",
  md: "h-14 w-14 text-sm",
  lg: "h-20 w-20 text-lg",
  xl: "h-24 w-24 text-xl",
};

function getInitials(name = "") {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function ProfileAvatar({
  photoUrl,
  name = "",
  size = "lg",
  onClick,
  showCameraBadge = false,
  className = "",
  variant = "light",
}) {
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.lg;
  const initials = getInitials(name);
  const Wrapper = onClick ? "button" : "div";

  const fallbackStyle =
    variant === "dark"
      ? "bg-white/15 text-white border-2 border-white/40"
      : "bg-blue-50 text-blue-600 border-2 border-blue-200";

  return (
    <Wrapper
      {...(onClick
        ? {
            type: "button",
            onClick,
            title: photoUrl ? "Change profile photo" : "Upload profile photo",
          }
        : {})}
      className={`relative inline-flex items-center justify-center rounded-full shrink-0 ${sizeClass} ${
        onClick ? "group cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/40" : ""
      } ${className}`}
    >
      {photoUrl ? (
        <img
          src={photoUrl}
          alt={name ? `${name}'s profile photo` : "Profile photo"}
          className={`h-full w-full rounded-full object-cover shadow-sm ${
            variant === "dark"
              ? "border-2 border-white/60"
              : "border-2 border-blue-100"
          }`}
        />
      ) : (
        <span
          className={`h-full w-full rounded-full flex items-center justify-center font-bold ${fallbackStyle}`}
        >
          {initials ? (
            <span>{initials}</span>
          ) : (
            <User className={size === "sm" ? "h-4 w-4" : "h-7 w-7"} />
          )}
        </span>
      )}

      {showCameraBadge && (
        <span className="absolute -bottom-0.5 -right-0.5 h-7 w-7 rounded-full bg-blue-600 text-white border-2 border-white flex items-center justify-center shadow-sm group-hover:bg-blue-700 transition-colors">
          <Camera className="h-3.5 w-3.5" />
        </span>
      )}
    </Wrapper>
  );
}
