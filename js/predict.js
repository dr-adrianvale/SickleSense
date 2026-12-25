/** Estimate 7-day crisis risk and name the three inputs that moved it most. */
export function predict(input, model) {
  const effects = Object.entries(model.features).map(([name, spec]) => {
    const value = input[name];
    if (!Number.isFinite(value) || value < spec.min || value > spec.max) {
      throw new RangeError(`${spec.label} must be from ${spec.min} to ${spec.max}`);
    }
    const effect = (model.coef[name] * (value - model.mean[name])) / model.scale[name];
    const shown = spec.binary ? (value ? "yes" : "no") : value;
    return { label: `${spec.label}: ${shown}`, effect };
  });
  const logit = effects.reduce((sum, { effect }) => sum + effect, model.intercept);
  const drivers = effects
    .sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect))
    .slice(0, 3)
    .map(({ label, effect }) => ({ label, raises: effect > 0 }));
  return { risk: 1 / (1 + Math.exp(-logit)), average: model.metrics.event_rate, drivers };
}
