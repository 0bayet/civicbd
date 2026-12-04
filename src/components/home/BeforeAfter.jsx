import { useId, useState } from "react";

export default function BeforeAfter({ before, after, label }) {
  const id = useId();
  const [pos, setPos] = useState(50);

  const jump = (value) => setPos(value);

  return (
    <div className="ba">
      <div className="ba__stage" style={{ "--pos": `${pos}%` }}>
        <img className="ba__img" src={before} alt={`Before: ${label}`} draggable="false" />
        <img className="ba__img ba__img--after" src={after} alt={`After: ${label}`} draggable="false" />
        <span className="ba__tag ba__tag--before">Before &middot; Reported</span>
        <span className="ba__tag ba__tag--after">After &middot; Resolved</span>
        <span className="ba__handle" aria-hidden="true">
          <span className="ba__grip">&#8660;</span>
        </span>
        <label htmlFor={id} className="visually-hidden">
          Comparison slider: drag to reveal the before or after photo
        </label>
        <input id={id} className="ba__range" type="range" min="0" max="100" step="1" value={pos} onChange={(event) => setPos(Number(event.target.value))} />
      </div>
      <div className="ba__toggle" role="group" aria-label="Show photo">
        <button type="button" className={pos <= 5 ? "is-on" : undefined} aria-pressed={pos <= 5} onClick={() => jump(0)}>
          Before
        </button>
        <button type="button" className={pos > 5 && pos < 95 ? "is-on" : undefined} aria-pressed={pos > 5 && pos < 95} onClick={() => jump(50)}>
          Compare
        </button>
        <button type="button" className={pos >= 95 ? "is-on" : undefined} aria-pressed={pos >= 95} onClick={() => jump(100)}>
          After
        </button>
      </div>
    </div>
  );
}
