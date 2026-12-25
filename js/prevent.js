/** Everyday prevention steps, plus topics to raise with a care team. */
export function preventionPlan({ age, severe, hydroxyurea }) {
  const daily = [
    "Drink fluids through the day, and more in heat or when active, unless your care team has set a limit.",
    "Avoid getting very hot or very cold. Dress in layers and warm up slowly after swimming.",
    "Pace exercise, rest often and stop before you are exhausted.",
    "Protect your sleep and find ways to lower stress. Talking to someone counts.",
    "Avoid smoking and second-hand smoke.",
    "Wash your hands often and keep a thermometer at home.",
    "Keep a written pain plan and your emergency contacts where others can find them.",
  ];
  const ask = [
    "Are my vaccines up to date, including pneumococcal, meningococcal and flu?",
    "What should I do, and whom should I call, if I get a fever?",
    "How should I prepare for flights, high altitude or surgery?",
  ];
  if (hydroxyurea) ask.push("When is my next blood test for hydroxyurea? Tell them if you are pregnant or planning a pregnancy.");
  else ask.push("Could hydroxyurea or another disease-modifying treatment help me?");
  if (age < 5) ask.push("Should my child take daily penicillin to prevent serious infection?");
  if (severe && age >= 2 && age <= 16) ask.push("Is the yearly transcranial Doppler (TCD) scan for stroke risk booked?");
  if (age >= 10) ask.push("When is my next dilated eye exam?");
  return { daily, ask };
}
