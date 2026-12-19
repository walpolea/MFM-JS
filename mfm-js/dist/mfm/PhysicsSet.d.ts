import { IElementType } from './Element';
export interface ElementDocumentation {
    type: string;
    summary: string;
    rule?: string;
}
export interface PhysicsSet {
    name: string;
    elements: IElementType[];
    documentation?: ElementDocumentation[];
}
export interface ElementTypeLookup {
    getType(type: string | IElementType): IElementType | undefined;
}
export declare class ScopedElementRegistry implements ElementTypeLookup {
    private readonly types;
    constructor(elements?: IElementType[], includeEmpty?: boolean);
    static fromPhysicsSet(physicsSet: PhysicsSet, includeEmpty?: boolean): ScopedElementRegistry;
    registerType(type: IElementType): void;
    getType(type: string | IElementType): IElementType | undefined;
    hasType(type: string | IElementType): boolean;
    listTypes(): IElementType[];
}
