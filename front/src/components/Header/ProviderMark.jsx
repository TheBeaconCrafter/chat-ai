/**
 * A small mark for the family a model belongs to, shown in the model pill and
 * the picker. The marks are simple geometric glyphs in the family's colour, not
 * vendor logos. A family without its own mark gets its initial in a rounded
 * square, so every row keeps the same 16px slot.
 */

const FAMILIES = [
  { id: "openai", match: /openai|(^|[^a-z])gpt|(^|[^a-z])o[134](-mini|-pro)?([^a-z0-9]|$)/i },
  { id: "anthropic", match: /anthropic|claude/i },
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

function OpenAiMark({ size }) {
  // The OpenAI logomark (the interlocking knot), in the text colour so it reads
  // in light and dark.
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        className="text-base-content"
        fill="currentColor"
        d="M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z"
      />
    </svg>
  );
}

function AnthropicMark({ size }) {
  // Claude's burst, filling the box, in Anthropic's clay orange.
  const spokes = Array.from({ length: 12 }, (_, i) => (i / 12) * 360);
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      {spokes.map((angle) => (
        <path
          key={angle}
          d="M8 8 7.1 1.1 8 0.6 8.9 1.1Z"
          fill="#d97757"
          transform={`rotate(${angle} 8 8)`}
        />
      ))}
      <circle cx="8" cy="8" r="1.7" fill="#d97757" />
    </svg>
  );
}

const MARKS = {
  openai: OpenAiMark,
  anthropic: AnthropicMark,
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
