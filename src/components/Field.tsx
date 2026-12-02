export function Field({ label, name, hint, as = "input", children, ...rest }: {
  label: string; name: string; hint?: string; as?: "input" | "textarea" | "select"; children?: React.ReactNode;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "name">) {
  const Tag = as as "input";
  const hintId = hint ? `${name}-hint` : undefined;
  return (
    <div className="grow">
      <label className="label" htmlFor={name}>{label}</label>
      <Tag id={name} name={name} className="input" aria-describedby={hintId} {...rest}>{children}</Tag>
      {hint && <p id={hintId} className="hint">{hint}</p>}
    </div>
  );
}
