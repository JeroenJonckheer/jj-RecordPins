import { Button, Field, MessageBar, MessageBarBody, Radio, RadioGroup, Textarea } from "@fluentui/react-components";
import * as React from "react";
import { Choices } from "../services/IDataService";
import { Choice, Person, PinValues, PinView, Settings, Translate } from "./types";

interface Props {
    pin: PinView;
    isNew: boolean;
    choices: Choices;
    /** Unsaved values from before the form was left. */
    restored?: PinValues;
    /** Status that closes a pin; gets its own button. */
    done?: Choice;
    me: Person;
    settings: Pick<Settings, "showPriority" | "showResponsible" | "showDates">;
    canSave: boolean;
    canDelete: boolean;
    canMove: boolean;
    busy: boolean;
    error: string;
    /** The user wants to leave while there are unsaved changes. */
    confirmLeave: boolean;
    t: Translate;
    onChange: (values: PinValues, dirty: boolean) => void;
    onSave: (values: PinValues) => void;
    onDelete: () => void;
    onMove: () => void;
    onPickPerson: () => Promise<Person | undefined>;
    formatDate: (date: Date) => string;
    onClose: () => void;
    onOpenForm: () => void;
    onLeave: () => void;
    onStay: () => void;
}

/** Quick create and quick edit of one pin. Rendered with a key per pin, so the fields start fresh for each pin. */
export function PinPanel(props: Props): React.ReactElement {
    const { pin, isNew, choices, settings, canSave, busy, t, restored, done, me, onChange } = props;
    const start = restored ?? pin;
    const [note, setNote] = React.useState(start.note);
    const [status, setStatus] = React.useState(start.status);
    const [priority, setPriority] = React.useState(start.priority);
    const [responsible, setResponsible] = React.useState(start.responsible);
    const [confirmDelete, setConfirmDelete] = React.useState(false);
    const noteField = React.useRef<HTMLTextAreaElement>(null);

    React.useEffect(() => {
        const field = noteField.current;
        // Opening an existing pin is often only to look: do not cover it with the keyboard of a phone.
        if (!isNew || !field) return;
        field.focus({ preventScroll: true });
        field.setSelectionRange(field.value.length, field.value.length);
        // Only when the panel opens.
    }, []);
    const dirty =
        note !== pin.note ||
        status !== pin.status ||
        priority !== pin.priority ||
        responsible?.id !== pin.responsible?.id;
    React.useEffect(
        () => onChange({ note, status, priority, responsible }, dirty),
        [note, status, priority, responsible, dirty, onChange]
    );

    const save = (state = status) => props.onSave({ note, status: state, priority, responsible });
    const pickPerson = async () => {
        const person = await props.onPickPerson();
        if (person) setResponsible(person);
    };
    const key = (e: React.KeyboardEvent) => {
        if (e.key === "Escape") props.onClose();
        else if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && canSave && !busy && (isNew || dirty)) save();
        else return;
        e.preventDefault();
        e.stopPropagation();
    };

    return (
        <section className="jj-record-pins-panel" aria-label={isNew ? t("NewPin") : pin.name} onKeyDown={key}>
            <header className="jj-record-pins-panel-head">
                <strong>{isNew ? t("NewPin") : pin.name}</strong>
                {canSave && (
                    <Button appearance="primary" disabled={busy || (!isNew && !dirty)} onClick={() => save()}>
                        {t("Save")}
                    </Button>
                )}
                <Button appearance="subtle" aria-label={t("Close")} title={t("Close")} onClick={props.onClose}>
                    ✕
                </Button>
            </header>
            {props.confirmLeave && (
                <div className="jj-record-pins-confirm" role="alert">
                    <span>{t("UnsavedChanges")}</span>
                    <Button appearance="primary" onClick={props.onStay}>
                        {t("KeepEditing")}
                    </Button>
                    <Button onClick={props.onLeave}>{t("Discard")}</Button>
                </div>
            )}
            {props.error && (
                <MessageBar intent="error" layout="multiline">
                    <MessageBarBody>{props.error}</MessageBarBody>
                </MessageBar>
            )}
            {restored && !props.confirmLeave && (
                <MessageBar intent="info" layout="multiline">
                    <MessageBarBody>{t("Restored")}</MessageBarBody>
                </MessageBar>
            )}
            <Field label={t("Note")}>
                <Textarea
                    ref={noteField}
                    value={note}
                    readOnly={!canSave}
                    maxLength={4000}
                    rows={4}
                    resize="vertical"
                    placeholder={canSave ? t("NotePlaceholder") : undefined}
                    onChange={(_, data) => setNote(data.value)}
                />
            </Field>
            <ChoiceField
                label={t("Status")}
                choices={choices.status}
                value={status}
                disabled={!canSave}
                onChange={setStatus}
            />
            {settings.showPriority && (
                <ChoiceField
                    label={t("Priority")}
                    choices={choices.priority}
                    value={priority}
                    disabled={!canSave}
                    onChange={setPriority}
                />
            )}
            {settings.showResponsible && (
                <div className="jj-record-pins-person" role="group" aria-label={t("Responsible")}>
                    <span className="jj-record-pins-person-label">{t("Responsible")}</span>
                    <span className="jj-record-pins-person-name">{responsible?.name ?? t("Nobody")}</span>
                    {canSave && (
                        <>
                            <Button size="small" onClick={() => void pickPerson()}>
                                {t(responsible ? "Change" : "Choose")}
                            </Button>
                            {responsible?.id !== me.id && (
                                <Button size="small" onClick={() => setResponsible(me)}>
                                    {t("Me")}
                                </Button>
                            )}
                            {responsible && (
                                <Button
                                    size="small"
                                    appearance="subtle"
                                    aria-label={t("Clear")}
                                    title={t("Clear")}
                                    onClick={() => setResponsible(null)}
                                >
                                    ✕
                                </Button>
                            )}
                        </>
                    )}
                </div>
            )}
            {props.canMove && <span className="jj-record-pins-tip">{t("HintDrag")}</span>}
            {settings.showDates && !isNew && (
                <dl className="jj-record-pins-dates">
                    <dt>{t("Created")}</dt>
                    <dd>{pin.createdOn ? props.formatDate(pin.createdOn) : "-"}</dd>
                    <dt>{t("Modified")}</dt>
                    <dd>{pin.modifiedOn ? props.formatDate(pin.modifiedOn) : "-"}</dd>
                </dl>
            )}
            {confirmDelete ? (
                <div className="jj-record-pins-confirm" role="alert">
                    <span>{t("ConfirmDelete")}</span>
                    <Button appearance="primary" disabled={busy} onClick={props.onDelete}>
                        {t("Delete")}
                    </Button>
                    <Button disabled={busy} onClick={() => setConfirmDelete(false)}>
                        {t("Cancel")}
                    </Button>
                </div>
            ) : (
                <div className="jj-record-pins-actions">
                    {canSave && !isNew && done && pin.status !== done.value && (
                        <Button disabled={busy} onClick={() => save(done.value)}>
                            <span className="jj-record-pins-option">
                                <span className="jj-record-pins-dot" style={{ background: done.color }} />
                                {done.label}
                            </span>
                        </Button>
                    )}
                    {isNew ? (
                        <Button disabled={busy} onClick={props.onClose}>
                            {t("Cancel")}
                        </Button>
                    ) : (
                        <>
                            <Button disabled={busy} onClick={props.onOpenForm}>
                                {t("FullForm")}
                            </Button>
                            {props.canMove && (
                                <Button disabled={busy} onClick={props.onMove}>
                                    {t("Move")}
                                </Button>
                            )}
                            {props.canDelete && (
                                <Button appearance="subtle" disabled={busy} onClick={() => setConfirmDelete(true)}>
                                    {t("Delete")}
                                </Button>
                            )}
                        </>
                    )}
                </div>
            )}
        </section>
    );
}

interface ChoiceFieldProps {
    label: string;
    choices: Choice[];
    value: number | null;
    disabled: boolean;
    onChange: (value: number) => void;
}

function ChoiceField({ label, choices, value, disabled, onChange }: ChoiceFieldProps): React.ReactElement | null {
    if (!choices.length) return null;
    return (
        <Field label={label}>
            <RadioGroup
                layout="horizontal"
                className="jj-record-pins-options"
                value={value === null ? "" : String(value)}
                disabled={disabled}
                onChange={(_, data) => onChange(Number(data.value))}
            >
                {choices.map((choice) => (
                    <Radio
                        key={choice.value}
                        value={String(choice.value)}
                        label={
                            <span className="jj-record-pins-option">
                                <span className="jj-record-pins-dot" style={{ background: choice.color }} />
                                {choice.label}
                            </span>
                        }
                    />
                ))}
            </RadioGroup>
        </Field>
    );
}
