import { Component } from "react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || "Unexpected rendering error." };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-950/30 p-5 text-sm text-rose-200">
          <p className="font-semibold">Section failed to render safely</p>
          <p className="mt-1 text-rose-300/80">{this.state.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}
