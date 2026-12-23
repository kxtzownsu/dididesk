import { accountSection } from "./sections/accounts.ts";
import { admissionSection } from "./sections/admission.ts";
import { attemptSection } from "./sections/attempts.ts";
import { closedSignupSection } from "./sections/closed-signup.ts";
import { configurationSection } from "./sections/configuration.ts";
import { managementSection } from "./sections/management.ts";
import { pairingSection } from "./sections/pairing.ts";
import { removalSection } from "./sections/removal.ts";
import { signalingSection } from "./sections/signaling.ts";
import {
  type ContractRunner,
  type ContractServer,
  contractEnvironment,
  type Section,
  type StartServer,
} from "./support/server.ts";

export {
  type ContractRunner,
  type ContractServer,
  contractEnvironment,
  type StartServer,
} from "./support/server.ts";

function runSections(
  runner: ContractRunner,
  start: () => Promise<ContractServer>,
  sections: Section[],
): void {
  let running: ContractServer | undefined;
  runner.beforeAll(async () => {
    running = await start();
  });
  runner.afterAll(async () => {
    await running?.stop();
  });
  const server = () => {
    if (!running) throw new Error("the contract server is not running");
    return running;
  };
  for (const section of sections) section(runner, server);
}

export function runServerContract(runner: ContractRunner, start: StartServer): void {
  runner.describe("server contract", () => {
    runSections(runner, () => start(contractEnvironment), [
      configurationSection,
      accountSection,
      pairingSection,
      managementSection,
      admissionSection,
      signalingSection,
      attemptSection,
      removalSection,
    ]);
  });
  runner.describe("server contract with closed signup", () => {
    const environment = { ...contractEnvironment, SIGNUP: "false" };
    runSections(runner, () => start(environment), [closedSignupSection]);
  });
}
