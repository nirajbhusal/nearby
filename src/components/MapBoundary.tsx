"use client";

import { Component, type ReactNode } from "react";
import { MapPinOff } from "lucide-react";

type Props = {
  children: ReactNode;
  /** Switches the screen to its list view, which needs no map. */
  onList: () => void;
};

type State = { message: string | null };

/**
 * A map that fails to start (no graphics support, a script that did not arrive)
 * should not take the whole screen down. Show a short note and keep the list in reach.
 * The note uses only static parts, so it cannot fail in turn.
 */
export class MapBoundary extends Component<Props, State> {
  state: State = { message: null };

  static getDerivedStateFromError(error: unknown): State {
    const text = error instanceof Error ? error.message : String(error);
    return { message: text.slice(0, 160) || "Unknown error" };
  }

  render() {
    if (this.state.message === null) return this.props.children;
    return (
      <div className="charge-map map-fallback" role="status">
        <MapPinOff size={44} strokeWidth={1.6} aria-hidden className="map-fallback-icon" />
        <p className="map-fallback-title">The map could not open here</p>
        <p className="map-fallback-text">Everything is still in the list.</p>
        <div className="map-fallback-actions">
          <button type="button" className="btn-primary" onClick={this.props.onList}>
            Show the list
          </button>
          <button type="button" className="btn-secondary" onClick={() => window.location.reload()}>
            Reload
          </button>
        </div>
        <p className="fine map-fallback-detail">Details: {this.state.message}</p>
      </div>
    );
  }
}
