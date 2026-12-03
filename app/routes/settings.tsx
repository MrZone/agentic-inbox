// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { Badge, Button, Input, Loader, Switch, useKumoToastManager } from "@cloudflare/kumo";
import { RobotIcon, ArrowCounterClockwiseIcon, BellIcon, ProhibitIcon, TrashIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { useMailbox, useUpdateMailbox } from "~/queries/mailboxes";

// Placeholder shown in the textarea when no custom prompt is set.
// The authoritative default prompt lives in workers/agent/index.ts (DEFAULT_SYSTEM_PROMPT).
const PROMPT_PLACEHOLDER = `You are an email assistant that helps manage this inbox. You read emails, draft replies, and help organize conversations.\n\nWrite like a real person. Short, direct, flowing prose. Plain text only.\n\n(Leave empty to use the full built-in default prompt)`;

export default function SettingsRoute() {
	const { mailboxId } = useParams<{ mailboxId: string }>();
	const toastManager = useKumoToastManager();
	const { data: mailbox } = useMailbox(mailboxId);
	const updateMailboxMutation = useUpdateMailbox();

	const [displayName, setDisplayName] = useState("");
	const [agentPrompt, setAgentPrompt] = useState("");
	const [autoDraftEnabled, setAutoDraftEnabled] = useState(true);
	const [feishuNotificationsEnabled, setFeishuNotificationsEnabled] = useState(false);
	const [blockedSenders, setBlockedSenders] = useState<string[]>([]);
	const [newBlockedSender, setNewBlockedSender] = useState("");
	const [isSaving, setIsSaving] = useState(false);

	useEffect(() => {
		if (mailbox) {
			setDisplayName(mailbox.settings?.fromName || mailbox.name || "");
			setAgentPrompt(mailbox.settings?.agentSystemPrompt || "");
			setAutoDraftEnabled(mailbox.settings?.autoDraftEnabled !== false);
			setFeishuNotificationsEnabled(mailbox.settings?.feishuNotificationsEnabled === true);
			setBlockedSenders(mailbox.settings?.blockedSenders || []);
		}
	}, [mailbox]);

	const handleSave = async () => {
		if (!mailbox || !mailboxId) return;
		setIsSaving(true);
		const settings = {
			...mailbox.settings,
			fromName: displayName,
			agentSystemPrompt: agentPrompt.trim() || undefined,
			autoDraftEnabled,
			feishuNotificationsEnabled,
			blockedSenders,
		};
		try {
			await updateMailboxMutation.mutateAsync({ mailboxId, settings });
			toastManager.add({ title: "Settings saved!" });
		} catch {
			toastManager.add({
				title: "Failed to save settings",
				variant: "error",
			});
		} finally {
			setIsSaving(false);
		}
	};

	const handleResetPrompt = () => {
		setAgentPrompt("");
	};

	if (!mailbox) {
		return (
			<div className="flex justify-center py-20">
				<Loader size="lg" />
			</div>
		);
	}

	const isCustomPrompt = agentPrompt.trim().length > 0;

	return (
		<div className="max-w-2xl px-4 py-4 md:px-8 md:py-6 h-full overflow-y-auto">
			<h1 className="text-lg font-semibold text-kumo-default mb-6">Settings</h1>

			<div className="space-y-6">
				{/* Account */}
				<div className="rounded-lg border border-kumo-line bg-kumo-base p-5">
					<div className="text-sm font-medium text-kumo-default mb-4">
						Account
					</div>
					<div className="space-y-3">
						<Input
							label="Display Name"
							value={displayName}
							onChange={(e) => setDisplayName(e.target.value)}
						/>
						<Input label="Email" type="email" value={mailbox.email} disabled />
					</div>
				</div>

				{/* Auto-Draft */}
				<div className="rounded-lg border border-kumo-line bg-kumo-base p-5">
					<div className="flex items-center justify-between">
						<div className="flex items-center gap-2">
							<RobotIcon size={16} weight="duotone" className="text-kumo-subtle" />
							<span className="text-sm font-medium text-kumo-default">
								Auto-Draft Replies
							</span>
							<Badge variant={autoDraftEnabled ? "primary" : "secondary"}>
								{autoDraftEnabled ? "On" : "Off"}
							</Badge>
						</div>
						<Switch
							checked={autoDraftEnabled}
							onCheckedChange={setAutoDraftEnabled}
						/>
					</div>
					<p className="text-xs text-kumo-subtle mt-3">
						When enabled, the AI agent automatically drafts a reply for every incoming email and saves it to the Drafts folder. Turn off to disable all automatic drafting.
					</p>
				</div>

				{/* Feishu Notifications */}
				<div className="rounded-lg border border-kumo-line bg-kumo-base p-5">
					<div className="flex items-center justify-between gap-3">
						<div className="flex items-center gap-2">
							<BellIcon size={16} weight="duotone" className="text-kumo-subtle" />
							<span id="feishu-notifications-label" className="text-sm font-medium text-kumo-default">
								Feishu Notifications
							</span>
						</div>
						<Switch
							aria-labelledby="feishu-notifications-label"
							aria-describedby="feishu-notifications-description"
							checked={feishuNotificationsEnabled}
							onCheckedChange={setFeishuNotificationsEnabled}
						/>
					</div>
					<p id="feishu-notifications-description" className="text-xs text-kumo-subtle mt-3">
						Notify the configured Feishu group when a new email arrives in this inbox.
					</p>
				</div>

				{/* Blocked Senders */}
				<div className="rounded-lg border border-kumo-line bg-kumo-base p-5">
					<div className="flex items-center gap-2 mb-3">
						<ProhibitIcon size={16} weight="duotone" className="text-kumo-subtle" />
						<span className="text-sm font-medium text-kumo-default">Blocked Senders</span>
						{blockedSenders.length > 0 && (
							<Badge variant="secondary">{blockedSenders.length}</Badge>
						)}
					</div>
					<p className="text-xs text-kumo-subtle mb-3">
						Emails from these addresses are automatically routed to Spam and never auto-drafted.
					</p>
					<div className="flex gap-2 mb-3">
						<Input
							placeholder="example@domain.com"
							value={newBlockedSender}
							onChange={(e) => setNewBlockedSender(e.target.value)}
							onKeyDown={(e) => {
								if (e.key === "Enter") {
									e.preventDefault();
									const trimmed = newBlockedSender.trim().toLowerCase();
									if (trimmed && !blockedSenders.includes(trimmed)) {
										setBlockedSenders([...blockedSenders, trimmed]);
									}
									setNewBlockedSender("");
								}
							}}
						/>
						<Button
							variant="secondary"
							onClick={() => {
								const trimmed = newBlockedSender.trim().toLowerCase();
								if (trimmed && !blockedSenders.includes(trimmed)) {
									setBlockedSenders([...blockedSenders, trimmed]);
								}
								setNewBlockedSender("");
							}}
						>
							Add
						</Button>
					</div>
					{blockedSenders.length > 0 && (
						<ul className="space-y-1">
							{blockedSenders.map((sender) => (
								<li key={sender} className="flex items-center justify-between rounded-md bg-kumo-recessed px-3 py-1.5">
									<span className="text-xs text-kumo-default font-mono">{sender}</span>
									<button
										type="button"
										onClick={() => setBlockedSenders(blockedSenders.filter((s) => s !== sender))}
										className="text-kumo-subtle hover:text-kumo-default"
									>
										<TrashIcon size={14} />
									</button>
								</li>
							))}
						</ul>
					)}
				</div>

				{/* Agent System Prompt */}
				<div className="rounded-lg border border-kumo-line bg-kumo-base p-5">
					<div className="flex items-center justify-between mb-4">
						<div className="flex items-center gap-2">
							<RobotIcon size={16} weight="duotone" className="text-kumo-subtle" />
							<span className="text-sm font-medium text-kumo-default">
								AI Agent Prompt
							</span>
							{isCustomPrompt ? (
								<Badge variant="primary">Custom</Badge>
							) : (
								<Badge variant="secondary">Default</Badge>
							)}
						</div>
						{isCustomPrompt && (
							<Button
								variant="ghost"
								size="xs"
								icon={<ArrowCounterClockwiseIcon size={14} />}
								onClick={handleResetPrompt}
							>
								Reset to default
							</Button>
						)}
					</div>
					<p className="text-xs text-kumo-subtle mb-3">
						Customize how the AI agent behaves for this mailbox.
						Leave empty to use the built-in default prompt.
					</p>
					<textarea
						value={agentPrompt}
						onChange={(e) => setAgentPrompt(e.target.value)}
						placeholder={PROMPT_PLACEHOLDER}
						rows={12}
						className="w-full resize-y rounded-lg border border-kumo-line bg-kumo-recessed px-3 py-2 text-xs text-kumo-default placeholder:text-kumo-subtle focus:outline-none focus:ring-1 focus:ring-kumo-ring font-mono leading-relaxed"
					/>
					<p className="text-xs text-kumo-subtle mt-2">
						The prompt is sent as the system message to the AI model.
						It controls the agent's personality, writing style, and behavior rules.
					</p>
				</div>

				{/* Save */}
				<div className="flex justify-end">
					<Button variant="primary" onClick={handleSave} loading={isSaving}>
						Save Changes
					</Button>
				</div>
			</div>
		</div>
	);
}
