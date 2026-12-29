export function Art({ id }: { id: number }) {
  return (
    <i
      className="art"
      style={{
        backgroundPosition:
          (id % 5) * 25 + "% " + Math.floor(id / 5) * 25 + "%",
      }}
    />
  );
}
