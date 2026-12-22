"use client";

import { Component, type ReactNode, Suspense } from "react";

/** Shows a stand-in while a model loads and if it can't, so there is always something to ride. */
export class ModelBoundary extends Component<{ standIn: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error("[workshop] model failed to load; using the stand-in", error);
  }
  render() {
    return this.state.failed ? this.props.standIn : <Suspense fallback={this.props.standIn}>{this.props.children}</Suspense>;
  }
}
