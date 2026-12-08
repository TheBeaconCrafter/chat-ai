/**
 * A small mark for the family a model belongs to, shown in the model pill and
 * the picker. The marks are simple geometric glyphs in the family's colour, not
 * vendor logos. A family without its own mark gets its initial in a rounded
 * square, so every row keeps the same 16px slot.
 */

const FAMILIES = [
  { id: "qwen", match: /qwen|qwq|alibaba/i },
  { id: "google", match: /gemma|gemini|google|medgemma/i },
  { id: "meta", match: /llama|meta/i },
  { id: "mistral", match: /mistral|mixtral|codestral|devstral|magistral|pixtral/i },
  { id: "deepseek", match: /deepseek/i },
  { id: "eurollm", match: /eurollm/i },
  { id: "glm", match: /(^|[^a-z])glm|zhipu|z\.ai/i },
];

export function modelFamily(model) {
  const haystack = [model?.company, model?.name, model?.id]
    .filter(Boolean)
    .join(" ");
  return FAMILIES.find((family) => family.match.test(haystack))?.id ?? null;
}

function QwenMark({ size }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 1.2 14 4.6v6.8L8 14.8 2 11.4V4.6Z" fill="#7c5cf2" />
      <path d="M8 4.6 11 6.3v3.4L8 11.4 5 9.7V6.3Z" fill="#ffffff" opacity="0.9" />
    </svg>
  );
}

function GoogleMark({ size }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      <path d="M14.4 8.2c0-.5 0-.9-.1-1.3H8v2.5h3.6a3.2 3.2 0 0 1-1.3 2v1.7h2.1c1.3-1.1 2-2.8 2-4.9Z" fill="#4285f4" />
      <path d="M8 14.6c1.8 0 3.3-.6 4.4-1.6l-2.1-1.6c-.6.4-1.4.7-2.3.7-1.7 0-3.2-1.2-3.7-2.8H2.1v1.7A6.6 6.6 0 0 0 8 14.6Z" fill="#34a853" />
      <path d="M4.3 9.3a4 4 0 0 1 0-2.6V5H2.1a6.6 6.6 0 0 0 0 6Z" fill="#fbbc05" />
      <path d="M8 3.9c1 0 1.9.3 2.6 1l1.9-1.9A6.6 6.6 0 0 0 2.1 5l2.2 1.7C4.8 5.1 6.3 3.9 8 3.9Z" fill="#ea4335" />
    </svg>
  );
}

function MetaMark({ size }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M2 9.6C2 7.4 3.2 5.4 4.6 5.4c1.7 0 2.6 2.4 3.4 3.6.8 1.2 1.6 2.6 3 2.6 1.3 0 2-1.1 2-2.4 0-1.8-1-3.8-2.4-3.8-1.6 0-2.5 2.2-3.2 3.4C6.7 10 5.8 11.6 4.4 11.6 3 11.6 2 10.8 2 9.6Z"
        fill="none"
        stroke="#0a7cff"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MistralMark({ size }) {
  const cells = [
    [1, 2], [11, 2],
    [1, 5], [4, 5], [8, 5], [11, 5],
    [1, 8], [4.5, 8], [7.5, 8], [11, 8],
    [1, 11], [11, 11],
  ];
  const colors = ["#ffd800", "#ffaf00", "#ff8205", "#fa500f"];
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      {cells.map(([x, y]) => (
        <rect
          key={`${x}-${y}`}
          x={x}
          y={y}
          width="3.5"
          height="3"
          fill={colors[Math.min(3, Math.floor((y - 2) / 3))]}
        />
      ))}
    </svg>
  );
}

function DeepSeekMark({ size }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M14.6 4.2c-.3-.1-.5.1-.7.3-.5-.6-1.3-.9-2.2-.9H8.9C5.4 3.6 2 5.7 1.4 9.3c-.2 1.3.2 2.4 1.1 3.1 1.2.9 3 .9 4.6.4 1.1.6 2.4.7 3.5.2 2.1-.8 3.1-3 3.1-5.3.4-.4.8-.9 1-1.5.2-.5.3-1.4-.1-2Z"
        fill="#4d6bfe"
      />
      <circle cx="11" cy="6.4" r="0.9" fill="#ffffff" />
      <path d="M4.2 10.6c1.4.6 3 .4 4.3-.5" stroke="#ffffff" strokeWidth="1" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function EuroLlmMark({ size }) {
  const stars = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2;
    return [8 + Math.cos(a) * 4.4, 8 + Math.sin(a) * 4.4];
  });
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="7.4" fill="#1d4ed8" />
      {stars.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="1" fill="#ffcc00" />
      ))}
    </svg>
  );
}

function GlmMark({ size }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      <rect x="1" y="1" width="14" height="14" rx="3.5" fill="#2f6bff" />
      <path d="M4.6 4.8h6.8L4.6 11.2h6.8" stroke="#ffffff" strokeWidth="1.7" fill="none" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

const MARKS = {
  deepseek: DeepSeekMark,
  eurollm: EuroLlmMark,
  glm: GlmMark,
  qwen: QwenMark,
  google: GoogleMark,
  meta: MetaMark,
  mistral: MistralMark,
};

export default function ProviderMark({ model, size = 16, className = "" }) {
  const Mark = MARKS[modelFamily(model)];
  if (Mark) {
    return (
      <span className={`inline-flex shrink-0 ${className}`}>
        <Mark size={size} />
      </span>
    );
  }
  const initial = (model?.name || model?.id || "?").trim().charAt(0).toUpperCase();
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.62) }}
      className={`inline-flex shrink-0 items-center justify-center rounded bg-base-300 font-semibold leading-none text-base-content/70 ${className}`}
    >
      {initial}
    </span>
  );
}
