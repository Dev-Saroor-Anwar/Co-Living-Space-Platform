export function Button({
  children,
  variant = "primary",
  size = "md",
  className = "",
  ...props
}) {
  const variants = {
    primary:
      "bg-slate-950 text-white hover:bg-slate-800 shadow-sm",
    secondary:
      "bg-white text-slate-900 border border-slate-200 hover:bg-slate-50 shadow-sm",
    ghost:
      "bg-transparent text-slate-700 hover:bg-slate-100"
  };

  const sizes = {
    sm: "min-h-9 px-3.5 py-1.5 text-xs",
    md: "min-h-10 px-5 py-2.5 text-sm",
    lg: "min-h-11 px-6 py-3 text-sm"
  };

  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-full font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
