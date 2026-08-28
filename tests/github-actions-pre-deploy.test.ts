/**
 * Tests for the pre-deploy TTL extension example workflow and CI/CD
 * documentation cross-links.
 *
 * These tests validate:
 * 1. The example workflow YAML file exists and has the correct structure
 * 2. The workflow uses sorokeep guard --keypair-env in one-time mode
 * 3. Required secrets are documented
 * 4. The CI/CD guide cross-links to the example
 */
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// --- Minimal YAML structure validator ---
// Avoids adding a yaml dependency; validates indentation-based nesting.
function validateYamlStructure(content: string): {
    valid: boolean;
    errors: string[];
} {
    const errors: string[] = [];
    const lines = content.split("\n");

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.trim() === "" || line.trim().startsWith("#")) continue;

        const indent = line.length - line.trimStart().length;
        if (indent % 2 !== 0) {
            errors.push(`Line ${i + 1}: odd indentation (${indent} spaces)`);
        }

        const trimmed = line.trim();
        if (trimmed.includes(": ") && trimmed.endsWith(":")) {
            // Potential structure issue — key with no value
            // This is valid for block mappings, so we skip
        }
    }

    return { valid: errors.length === 0, errors };
}

// --- File loading ---
const workflowPath = resolve(
    process.cwd(),
    ".github/workflows/examples/pre-deploy-ttl-extension.yml",
);
const cicdDocPath = resolve(process.cwd(), "docs/CICD.md");

let workflowContent: string;
let cicdDocContent: string;

beforeAll(() => {
    try {
        workflowContent = readFileSync(workflowPath, "utf8");
    } catch {
        workflowContent = "";
    }
    try {
        cicdDocContent = readFileSync(cicdDocPath, "utf8");
    } catch {
        cicdDocContent = "";
    }
});

describe("Example workflow YAML file", () => {
    it("exists at .github/workflows/examples/pre-deploy-ttl-extension.yml", () => {
        expect(workflowContent).not.toBe("");
    });

    it("has valid YAML structure (no odd indentation)", () => {
        const result = validateYamlStructure(workflowContent);
        expect(result.valid).toBe(true);
        if (!result.valid) {
            expect.fail(`YAML issues:\n${result.errors.join("\n")}`);
        }
    });

    it("has a descriptive workflow name", () => {
        expect(workflowContent).toMatch(/name:\s*["']?.*pre-deploy/i);
    });

    it("triggers on push to main and/or workflow_dispatch", () => {
        const hasPushMain =
            /on:/.test(workflowContent) &&
            /push/.test(workflowContent) &&
            /main/.test(workflowContent);
        const hasWorkflowDispatch = /workflow_dispatch/.test(workflowContent);
        expect(hasPushMain || hasWorkflowDispatch).toBe(true);
    });

    it("uses sorokeep guard command", () => {
        expect(workflowContent).toContain("sorokeep guard");
    });

    it("uses --keypair-env flag for one-time extension (not --auto-extend)", () => {
        expect(workflowContent).toContain("--keypair-env");
        // The actual sorokeep guard command must NOT include --auto-extend.
        // Extract only the run: command blocks (not comments) and check.
        const runBlocks = workflowContent.split(/run:\s*[|>-]/g).slice(1);
        for (const block of runBlocks) {
            expect(block).not.toMatch(/sorokeep guard.*--auto-extend/);
        }
    });

    it("references a Stellar secret key secret (STELLAR_SECRET_KEY or equivalent)", () => {
        const hasSecretRef =
            /\$\{\{\s*secrets\.\w*(?:SECRET|KEY)\w*\s*\}\}/i.test(
                workflowContent,
            ) ||
            /STELLAR_SECRET_KEY/.test(workflowContent);
        expect(hasSecretRef).toBe(true);
    });

    it("includes a contract ID placeholder or variable", () => {
        const hasContractId =
            /\$\{\{\s*(?:secrets\.\w*|inputs\.\w*|vars\.\w*|env\.\w*)contract/i.test(
                workflowContent,
            ) || /CONTRACT_ID/i.test(workflowContent);
        expect(hasContractId).toBe(true);
    });

    it("includes error handling (set -e or fail-fast or exit code check)", () => {
        const hasErrorHandling =
            /set -euo pipefail/.test(workflowContent) ||
            /set -e/.test(workflowContent) ||
            /exit-code/.test(workflowContent) ||
            /if:\s*failure\(\)/.test(workflowContent) ||
            /continue-on-error/.test(workflowContent);
        expect(hasErrorHandling).toBe(true);
    });

    it("documents that sorokeep must be installed before guard runs", () => {
        const hasInstall =
            /npm ci/.test(workflowContent) ||
            /npm install/.test(workflowContent) ||
            /npx sorokeep/.test(workflowContent) ||
            /npm run build/.test(workflowContent) ||
            /sorokeep.*install/.test(workflowContent) ||
            /setup.*node/.test(workflowContent);
        expect(hasInstall).toBe(true);
    });

    it("includes comments explaining the workflow purpose", () => {
        const commentLines = workflowContent
            .split("\n")
            .filter((l) => l.trim().startsWith("#") && l.trim().length > 1);
        expect(commentLines.length).toBeGreaterThan(0);
    });
});

describe("CI/CD documentation cross-links", () => {
    it("CI/CD guide exists", () => {
        expect(cicdDocContent).not.toBe("");
    });

    it("mentions pre-deploy TTL extension example", () => {
        const hasPreDeployRef =
            /pre-deploy/i.test(cicdDocContent) ||
            /ttl.?extension/i.test(cicdDocContent) ||
            /extend.*ttl/i.test(cicdDocContent);
        expect(hasPreDeployRef).toBe(true);
    });

    it("links to the example workflow file", () => {
        const hasLink =
            /pre-deploy-ttl-extension\.yml/.test(cicdDocContent) ||
            /\.github\/workflows\/examples\//.test(cicdDocContent);
        expect(hasLink).toBe(true);
    });

    it("mentions the guard command", () => {
        expect(cicdDocContent).toContain("guard");
    });

    it("mentions --keypair-env flag", () => {
        expect(cicdDocContent).toContain("--keypair-env");
    });
});
