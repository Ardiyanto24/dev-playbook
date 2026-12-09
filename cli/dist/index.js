#!/usr/bin/env node

// cli/src/index.ts
import { Command } from "commander";
var program = new Command();
program.name("agent-guides").description("Modular AI coding agent guide composer").version("0.1.0");
program.parse();
