interface Props {
  title: string;
  description?: string;
}
export function EmptyState({ title, description }: Props) {
  return (
    <div style={{ padding: 48, textAlign: "center", color: "#6b7280" }}>
      <h3 style={{ margin: 0 }}>{title}</h3>
      {description && <p style={{ marginTop: 8 }}>{description}</p>}
    </div>
  );
}
