# Contributing to SickleSense

Contributions are welcome, from code to clinical review to translation. The most valuable
contributions are the ones that replace an assumption with a measurement.

## Ground rules

1. **Safety never depends on the AI.** Emergency checks live in `js/safety.js` and run before
   anything else. If you add a tool that could return a reassuring answer, route it through those
   checks first.
2. **No stigma, anywhere.** Say "a person with sickle cell", never "sickler" or "sufferer". Pain is
   believed, never questioned. This applies to code comments and commit messages too.
3. **State the limits where the claim is made.** Every number shown to a user says what it is based
   on. Do not let a synthetic result read as a clinical one.
4. **Nothing leaves the device.** No servers, no analytics, no uploads. The chat sends messages only
   to the provider the user chose, with their own key.
5. **Never claim to diagnose or to change treatment.** Help people prepare questions instead.

## How the code is laid out

Each module is pure: inputs in, data out, no DOM. `js/app.js` is the only file that touches the page.
If you are adding a tool, write the logic as a module with its own tests, then wire it up in
`js/app.js`.

## Running things

```bash
npm test                        # the whole suite
node --test tests/sicklesense.test.js
npm start                       # the app at http://localhost:8000
python model/train.py           # retrain the crisis model
```

No build step and no runtime dependencies. Please keep it that way: a clinic on a slow connection
should be able to open one file.

## Pull requests

- One change per pull request, with a test that would fail without it.
- Say in the description what evidence backs a medical claim, and link it.
- New constants in `js/biophysics.js` or `js/labs.js` need a citation in the code comment, or a note
  that they are illustrative.
- Synthetic data is fine, but it must be labelled synthetic wherever a user can see its results.

## Data

Do not commit patient data, even de-identified, and do not add a dataset without an explicit licence
that permits redistribution. If you have access to consented, ethically approved data, please open an
issue first so we can plan the validation properly rather than bolt it on.
