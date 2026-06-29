const VARIANT_CLASSES = {
  primary: 'bg-accent text-white hover:bg-blue-600 focus:ring-accent',
  secondary: 'bg-card text-primary border border-slate-700 hover:border-slate-600 focus:ring-slate-600',
  danger: 'bg-red-600 text-white hover:bg-red-500 focus:ring-red-500',
  ghost: 'bg-transparent text-primary hover:bg-slate-800 focus:ring-slate-600',
};

export default function Button({
  children,
  variant = 'primary',
  type = 'button',
  disabled = false,
  isLoading = false,
  className = '',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      className={`inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${className}`}
      {...props}
    >
      {isLoading ? 'Please wait…' : children}
    </button>
  );
}