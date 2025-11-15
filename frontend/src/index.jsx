import React from "react";
import { createRoot } from "react-dom/client";
import "./chart-init";
import "./index.css";
import App from "./App";

class ErrorBoundary extends React.Component {
	constructor(props) {
		super(props);
		this.state = { error: null };
	}

	static getDerivedStateFromError(error) {
		return { error };
	}

	componentDidCatch(error, info) {
		console.error("App crashed:", error, info);
	}

	render() {
		const { error } = this.state;
		if (error) {
			return (
				<div style={{ padding: 24, fontFamily: "system-ui, sans-serif" }}>
					<h1 style={{ fontSize: "1.25rem", marginBottom: "0.5rem" }}>
						Application error
					</h1>
					<p style={{ margin: 0 }}>App crashed: {String(error)}</p>
				</div>
			);
		}
		return this.props.children;
	}
}

const rootElement = document.getElementById("root");
if (!rootElement) {
	throw new Error("Root element with id 'root' not found");
}

const root = createRoot(rootElement);
root.render(
	<React.StrictMode>
		<ErrorBoundary>
			<App />
		</ErrorBoundary>
	</React.StrictMode>
);
