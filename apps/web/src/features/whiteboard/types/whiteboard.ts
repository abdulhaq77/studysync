export type WhiteboardElementType =
  | "pen"
  | "rectangle"
  | "circle"
  | "line"
  | "arrow"
  | "text"
  | "sticky";

export interface WhiteboardElement {
  id: string;
  type: WhiteboardElementType;
  x: number;
  y: number;
  width?: number;
  height?: number;
  points?: number[];
  text?: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  fontSize?: number;
  rotation?: number;
}

export interface Whiteboard {
  _id: string;
  roomId: string;
  elements: WhiteboardElement[];
  revision: number;
  createdBy: string;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export type WhiteboardElementChanges = Partial<
  Pick<
    WhiteboardElement,
    | "x"
    | "y"
    | "width"
    | "height"
    | "points"
    | "text"
    | "fill"
    | "stroke"
    | "strokeWidth"
    | "fontSize"
    | "rotation"
  >
>;

export type WhiteboardOperation =
  | {
      type: "add";
      element: WhiteboardElement;
    }
  | {
      type: "update";
      elementId: string;
      changes: WhiteboardElementChanges;
    }
  | {
      type: "delete";
      elementId: string;
    }
  | {
      type: "clear";
    };

export interface WhiteboardApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface WhiteboardSocketAck {
  success: boolean;
  message: string;
  code?: string;
  data?: {
    whiteboard?: Whiteboard;
    revision?: number;
    userIds?: string[];
  };
}

export interface WhiteboardJoinPayload {
  roomId: string;
}

export interface WhiteboardOperationPayload {
  roomId: string;
  baseRevision: number;
  operation: WhiteboardOperation;
}

export interface WhiteboardOperationBroadcast {
  roomId: string;
  actorId: string;
  operation: WhiteboardOperation;
  revision: number;
  updatedAt: string;
}

export interface WhiteboardSyncPayload {
  roomId: string;
  whiteboard: Whiteboard;
}

export interface WhiteboardCursorPayload {
  roomId: string;
  x: number;
  y: number;
}

export interface RemoteWhiteboardCursor {
  roomId: string;
  userId: string;
  x: number;
  y: number;
}

export interface WhiteboardPresencePayload {
  roomId: string;
  userIds: string[];
}
