interface CountdownProps {
  currentNumber: number;
}

/** The big gold 3, 2, 1. */
const Countdown = ({ currentNumber }: CountdownProps) => (
  <div
    role="status"
    className="pointer-events-none fixed inset-0 grid place-items-center font-display text-gold"
  >
    {/* A new key makes each number a new element, so its animation plays again */}
    <span key={currentNumber} className="countdown-number">
      {currentNumber}
    </span>
  </div>
);

export default Countdown;
