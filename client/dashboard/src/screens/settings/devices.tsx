import { Panel, PanelHeader } from "@opendesk/ui";
import { Globe } from "lucide-react";
import { useCallback } from "react";
import { listDevices, removeDevice } from "../../api/devices.ts";
import { ErrorNotice, Loading } from "../../components/notice.tsx";
import { useResource } from "../../lib/use-resource.ts";
import { keyFingerprint, loadDeviceKey } from "../../sdk.ts";
import { KeyList } from "./key-list.tsx";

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
    <Panel aria-label="Authorized browsers">
      <PanelHeader
        title="Authorized browsers"
        description="Browsers that can ask your machines for a connection. A Mac shows the same fingerprint in its OpenDesk settings."
        icon={<Globe size={16} />}
      />
      {error ? <ErrorNotice message={error} /> : null}
      {!data && !error ? <Loading label="Loading browsers" /> : null}
      {data?.length === 0 ? (
        <p className="panel-body">No browsers yet. Pairing a machine adds this one.</p>
      ) : null}
      {data?.length ? (
        <KeyList
          entries={data}
          removeWarning={(entry) =>
            entry.current
              ? "This is the browser you're using. It is removed from this server and from every Mac, right away or when an offline Mac reconnects. To connect again you need each Mac's recovery code."
              : "It is removed from this server and from every Mac, right away or when an offline Mac reconnects."
          }
          onRemove={async (entry) => {
            await removeDevice(entry.key);
            await reload();
          }}
        />
      ) : null}
    </Panel>
  );
}
