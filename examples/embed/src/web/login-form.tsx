import { type SyntheticEvent, useState } from "react";
import { logIn } from "./api.ts";
import { formText } from "./form-text.ts";
import { useTask } from "./use-task.ts";

export function LoginForm({ onSignedIn }: { onSignedIn: () => void }) {
  const [name, setName] = useState("");
  const task = useTask();

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = formText(new FormData(event.currentTarget), "password");
    task.run(async () => {
      await logIn(name, password);
      onSignedIn();
    });
  }

  return (
    <form className="card" onSubmit={submit}>
      <h1>Sign in</h1>
      <label>
        Name
        <input
          name="name"
          autoComplete="username"
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <label>
        Password
        <input name="password" type="password" autoComplete="current-password" required />
      </label>
      {task.error ? <p role="alert">{task.error}</p> : null}
      <button type="submit" disabled={task.pending}>
        Sign in
      </button>
    </form>
  );
}
