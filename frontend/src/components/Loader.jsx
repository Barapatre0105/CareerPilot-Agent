export default function Loader({ label = "Loading..." }) {
  return (
    <div className="flex items-center justify-center gap-3 py-8 text-sm text-gray-600">
      <span className="h-5 w-5 rounded-full border-2 border-rose-600 border-t-transparent animate-spin" />
      <span>{label}</span>
    </div>
  );
}
