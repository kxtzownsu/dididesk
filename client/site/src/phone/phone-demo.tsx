import { Segmented } from "@dididesk/ui";
import { useState } from "react";
import phoneGlow from "../art/phone.png";
import { Card } from "../components/card.tsx";
import { type Gesture, GESTURES } from "./gestures.ts";
import { PhonePicture } from "./phone-picture.tsx";

export function PhoneDemo() {
  const [gesture, setGesture] = useState<Gesture>("tap");
  const line = GESTURES.find(({ value }) => value === gesture)?.line;
  return (
    <Card id="phone" title="Works from your phone too" line={<span role="status">{line}</span>}>
      <div className="phone-stage" aria-hidden="true">
        <img
          className="phone-glow"
          src={phoneGlow}
          width={720}
          height={234}
          loading="lazy"
          alt=""
        />
        <PhonePicture gesture={gesture} />
      </div>
      <Segmented
        className="phone-gestures"
        label="Phone controls"
        options={GESTURES}
        value={gesture}
        onChange={setGesture}
      />
    </Card>
  );
}
