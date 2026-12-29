/*
 * Author: Jeroen Jonckheer
 * Demo page for the README recording: the real control on top of the in-memory data service.
 * Build and serve it with `npm run demo:serve`, record it with `npm run demo`.
 */
import * as React from "react";
import * as ReactDOM from "react-dom";
import { RecordPinsApp } from "../RecordPins/components/RecordPinsApp";
import { Settings } from "../RecordPins/components/types";
import "../RecordPins/css/RecordPins.css";
import { Picture } from "../RecordPins/services/IDataService";
import { MockDataService } from "../RecordPins/services/MockDataService";
import "./demo.styles.css";

// The build of the control turns the resx files into resources of the host; here they are read as text.
declare const RESX: string;
const texts = new Map(
    Array.from(new DOMParser().parseFromString(RESX, "text/xml").querySelectorAll("data")).map((node) => [
        node.getAttribute("name"),
        node.querySelector("value")?.textContent ?? "",
    ])
);

class PhotoService extends MockDataService {
    constructor(changed: () => void) {
        super(changed);
        this.pins = [];
        this.pin("pump", 64, 53, "Type plate unreadable", 1);
        this.pin("pump", 83, 67, "Fan cover replaced", 2);
        this.pin("plan", 25, 30, "Radiator leaks", 0);
    }
    public async getPictures(): Promise<Picture[]> {
        if (!this.pictures.length) {
            const get = async (file: string) => (await fetch(`/media/${file}`)).blob();
            await this.store("pump", "Pump P-101", await get("pump-with-crack.jpg"));
            await this.store("plan", "Pump room", await get("floorplan.png"));
        }
        return [...this.pictures];
    }
}

const settings: Settings = {
    colorBy: "status",
    pinSize: "medium",
    pinLabels: false,
    showPriority: true,
    showResponsible: true,
    showDates: false,
    showLegend: true,
    allowImages: true,
    allowCreate: true,
    allowEdit: true,
    allowMove: true,
    allowDelete: true,
    wheelZoom: true,
    height: 500,
    showDebug: false,
};
const parent = { table: "demo", id: "demo", source: "demo" };

function DemoCursor(): React.ReactElement {
    const ref = React.useRef<HTMLDivElement>(null);
    React.useEffect(() => {
        const move = (e: MouseEvent) => {
            if (ref.current) ref.current.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
        };
        const press = (e: MouseEvent) => ref.current?.classList.toggle("is-press", e.type === "pointerdown");
        document.addEventListener("pointermove", move, true);
        document.addEventListener("pointerdown", press, true);
        document.addEventListener("pointerup", press, true);
    }, []);
    return (
        <div ref={ref} className="demo-cursor" aria-hidden="true">
            <svg width="22" height="26" viewBox="0 0 22 26">
                <path d="M2 2 L2 22 L7 17 L11 25 L14 24 L10 16 L17 16 Z" fill="#000" stroke="#fff" strokeWidth="1.2" />
            </svg>
        </div>
    );
}

function Demo(): React.ReactElement {
    const [revision, setRevision] = React.useState(1);
    const changed = React.useCallback(() => setRevision((n) => n + 1), []);
    const service = React.useMemo(() => new PhotoService(changed), [changed]);
    const t = React.useCallback((key: string) => texts.get(key) ?? key, []);
    return (
        <div className="demo-page">
            <div className="demo-frame">
                <div className="demo-title">Inspection · Pump P-101</div>
                <div className="demo-body">
                    <RecordPinsApp
                        service={service}
                        parent={parent}
                        me={{ id: "u1", name: "Sam Tester" }}
                        settings={settings}
                        pins={service.pins}
                        unplaced={0}
                        datasetError=""
                        complete
                        revision={revision}
                        readOnly={false}
                        t={t}
                        formatDate={(date) => date.toLocaleString()}
                        refresh={changed}
                    />
                </div>
            </div>
            <DemoCursor />
        </div>
    );
}

ReactDOM.render(<Demo />, document.getElementById("root"));
