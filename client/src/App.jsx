import { useState } from 'react'
import heroImg from './assets/hero.png'
import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'
import './App.css'

// Import the dashboard component
import WorkspaceDashboard from "./WorkspaceDashboard.jsx";

// App is top level component rendered by Vite starter project
export default function App() {
  // Using the component as a JSX tag displays dashboard inside App
  return <WorkspaceDashboard />;
}