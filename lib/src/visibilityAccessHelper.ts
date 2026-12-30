import type {
    ArrayVisibility,
    ObjectVisibility,
} from './schema';

/**
 * Returns the visibility of the fields or rows of a shown object or list
 * field, to pass to the component that renders it, as `getErrorObject` does
 * for errors. It is `undefined` for a hidden field.
 */
export function getVisibilityObject<T>(
    value: ObjectVisibility<T> | boolean | undefined,
): ObjectVisibility<T> | undefined
export function getVisibilityObject<T>(
    value: ArrayVisibility<T> | boolean | undefined,
): ArrayVisibility<T> | undefined
export function getVisibilityObject<T>(
    value: ArrayVisibility<T> | ObjectVisibility<T> | boolean | undefined,
) {
    return typeof value === 'object' ? value : undefined;
}
