import { Router } from "express";
import { resolveCode } from "../services/link.service.js";
import { Click } from "../models/click.model.js";

const rr = Router();

rr.get("/:code", async (req, res) => {
  const { code } = req.params;
  if (!/^[0-9a-zA-Z_-]{3,30}$/.test(code))
    return res.status(404).send("Not found"); // cheap reject
  const url = await resolveCode(code);
  if (!url) return res.status(404).send("Link not found");
  // fire-and-forget: Rahul doesn't wait for analytics. Day 46 replaces this with SQS.
  Click.create({
    code,
    browser: req.get("user-agent"),
    referrer: req.get("referer"),
  }).catch((e) => req.log.error(e));
  res.redirect(302, url); // 302, not 301
});

export default rr;
