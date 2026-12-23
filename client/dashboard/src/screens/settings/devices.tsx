import { Globe } from "lucide-react";
import { useCallback } from "react";
import { listDevices, removeDevice } from "../../api/devices.ts";
import { ErrorNotice, Loading } from "../../components/notice.tsx";
import { useResource } from "../../lib/use-resource.ts";
import { keyFingerprint, loadDeviceKey } from "../../sdk.ts";
import { KeyList } from "./key-list.tsx";
import { Section } from "./section.tsx";

async function loadDevices(userId: string) {
  const [devices, currentKey] = await Promise.all([listDevices(), loadDeviceKey(userId)]);
  return Promise.all(
    devices.map(async (device) => ({
      key: device.key,
      name: device.label,
      fingerprint: await keyFingerprint(device.key),
      createdAt: device.createdAt,
      current: device.key === currentKey,
    })),
  );
}

export function Devices({ userId }: { userId: string }) {
  const load = useCallback(() => loadDevices(userId), [userId]);
  const { data, error, reload } = useResource(load);

  return (
    <Section title="Authorized browsers">
      {error ? <ErrorNotice message={error} /> : null}
      {!data && !error ? <Loading label="Loading browsers" /> : null}
      {data?.length === 0 ? <p className="text-muted-foreground">None yet</p> : null}
      {data?.length ? (
        <KeyList
          entries={data}
          icon={Globe}
          removeWarning={(entry) =>
            entry.current
              ? "This is the browser you're using. It loses access to every Mac, and you need each Mac's recovery code to connect again."
              : "It loses access to every Mac. A Mac that's offline removes it when it reconnects."
          }
          onRemove={async (entry) => {
            await removeDevice(entry.key);
            await reload();
          }}
        />
      ) : null}
    </Section>
  );
}
