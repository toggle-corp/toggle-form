import {
    accumulateVisibility,
    addCondition,
} from './schema';
import type { ObjectSchema } from './schema';
import { getVisibilityObject } from './visibilityAccessHelper';
import {
    nullValue,
    undefinedValue,
    PartialForm,
} from './types';

interface FormType {
    detailed: boolean;
    locked: boolean;
    note: string;
    secret: string;
    tags: string[];
    fixed: string[];
}

type FormValue = PartialForm<FormType>;
type FormSchema = ObjectSchema<FormValue>;
type FormSchemaFields = ReturnType<FormSchema['fields']>;

const schema: FormSchema = {
    fields: (value): FormSchemaFields => addCondition(
        {
            detailed: {},
            secret: { forceValue: undefinedValue },
            locked: { forceValue: undefinedValue, hidden: true },
            fixed: { forceValue: ['a'] },
        } as FormSchemaFields,
        value,
        ['detailed'],
        ['note', 'tags'],
        (val) => (val?.detailed ? {
            note: {},
            tags: {},
        } : {
            note: { forceValue: nullValue },
            tags: { forceValue: [] },
        }),
    ),
};

test('fields forced to null or an empty list, or marked hidden, are hidden', () => {
    expect(accumulateVisibility({}, schema)).toEqual({
        detailed: true,
        secret: true,
        locked: false,
        fixed: true,
        note: false,
        tags: false,
    });
});

test('conditional fields show once their condition holds', () => {
    expect(accumulateVisibility({ detailed: true }, schema)).toEqual({
        detailed: true,
        secret: true,
        locked: false,
        fixed: true,
        note: true,
        tags: true,
    });
});

interface RowType {
    client_id: string;
    unit: 'people' | 'households';
    people: number;
    households: number;
}

interface NestedFormType {
    kind: 'simple' | 'detailed';
    details: {
        note: string;
        extra: string;
    };
    rows: RowType[];
}

type NestedFormValue = PartialForm<NestedFormType, 'client_id'>;
type NestedFormSchema = ObjectSchema<NestedFormValue>;
type NestedFormSchemaFields = ReturnType<NestedFormSchema['fields']>;
type RowValue = NonNullable<NestedFormValue['rows']>[number];
type RowSchemaFields = ReturnType<ObjectSchema<RowValue, NestedFormValue>['fields']>;

const nestedSchema: NestedFormSchema = {
    fields: (value): NestedFormSchemaFields => addCondition(
        {
            kind: {},
            rows: {
                keySelector: (row) => row.client_id,
                member: () => ({
                    fields: (row): RowSchemaFields => addCondition(
                        {
                            client_id: {},
                            unit: {},
                        } as RowSchemaFields,
                        row,
                        ['unit'],
                        ['people', 'households'],
                        (val) => ({
                            people: val?.unit === 'people' ? {} : { forceValue: nullValue },
                            households: val?.unit === 'households' ? {} : { forceValue: nullValue },
                        }),
                    ),
                }),
            },
        } as NestedFormSchemaFields,
        value,
        ['kind'],
        ['details'],
        (val) => ({
            details: val?.kind === 'detailed' ? {
                fields: () => ({
                    note: {},
                    extra: { forceValue: nullValue },
                }),
            } : { forceValue: nullValue },
        }),
    ),
};

test('the fields of a shown object and the rows of a list have their own visibility', () => {
    expect(accumulateVisibility({
        kind: 'detailed',
        rows: [
            { client_id: 'a', unit: 'people' },
            { client_id: 'b', unit: 'households' },
        ],
    }, nestedSchema)).toEqual({
        kind: true,
        details: { note: true, extra: false },
        rows: {
            a: {
                client_id: true,
                unit: true,
                people: true,
                households: false,
            },
            b: {
                client_id: true,
                unit: true,
                people: false,
                households: true,
            },
        },
    });
});

test('a hidden object is false, and a shown list without rows is empty', () => {
    const visibility = accumulateVisibility({ kind: 'simple' }, nestedSchema);
    expect(visibility.details).toBe(false);
    expect(visibility.rows).toEqual({});
    expect(getVisibilityObject(visibility.details)).toBeUndefined();
    expect(getVisibilityObject(visibility.rows)).toEqual({});
});

test('the fields of a missing object follow its conditions as an empty object', () => {
    type Value = PartialForm<{ health: { kind: string, beds: number } }>;
    const schemaWithEarlyReturn: ObjectSchema<Value> = {
        fields: () => ({
            health: {
                fields: (health) => {
                    const base = { kind: {}, beds: {} };
                    if (!health) {
                        return base;
                    }
                    return {
                        ...base,
                        beds: health.kind === 'hospital' ? {} : { forceValue: nullValue },
                    };
                },
            },
        }),
    };
    expect(accumulateVisibility({}, schemaWithEarlyReturn)).toEqual({
        health: { kind: true, beds: false },
    });
});
