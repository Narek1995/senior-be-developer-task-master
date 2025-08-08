import { Message } from "./Database";

type QueuedMessage = {
    message: Message;
    status: "pending" | "in-progress" | "done";
};

export class Queue {
    private messages: QueuedMessage[] = [];
    private keysInProgress: Set<string> = new Set();

    private waiters: (() => void)[] = [];

    Enqueue = (message: Message) => {
        this.messages.push({
            message,
            status: "pending",
        });
        this.waiters.shift()?.();
    };

    Dequeue = async (workerId: number): Promise<Message | undefined> => {
        while (true) {
            for (const msg of this.messages) {
                if (
                    msg.status === "pending" &&
                    !this.keysInProgress.has(msg.message.key)
                ) {
                    msg.status = "in-progress";
                    this.keysInProgress.add(msg.message.key);
                    return msg.message;
                }
            }

            if (this.messages.length === 0) {
                return undefined;
            }

            await new Promise<void>((resolve) => {
                this.waiters.push(resolve);
            });
        }
    };

    Confirm = (workerId: number, messageId: string) => {
        for (const [i,msg] of  this.messages.entries()) {
            if (msg.message.id === messageId && msg.status === "in-progress") {
                msg.status = "done";
                this.keysInProgress.delete(msg.message.key);
                this.messages.splice(i, 1);

                this.waiters.shift()?.();
                return;
            }
        }
    };

    Size = () => this.messages.length;
}
