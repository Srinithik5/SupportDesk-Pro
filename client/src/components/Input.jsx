export default function Input({ label, id, error, className = '', ...props }) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-primary">
          {label}
        </label>
      )}
      <input
        id={id}
        className={`w-full rounded-md border border-slate-700 bg-background px-3 py-2 text-sm text-primary placeholder-slate-500 outline-none focus:border-accent focus:ring-1 focus:ring-accent ${
          error ? 'border-red-500' : ''
        } ${className}`}
        {...props}
      />
      {error && <span className="text-xs text-red-400">{error}</span>}
    </div>
  );
}