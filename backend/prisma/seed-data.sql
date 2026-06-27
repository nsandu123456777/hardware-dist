--
-- PostgreSQL database dump
--

\restrict NTQ4lSQNdwMtJXTnZ1zPgOZzmYPQpckwTmCzcqUpCfePLm9FP6vs0VDce4neVrR

-- Dumped from database version 15.18 (Homebrew)
-- Dumped by pg_dump version 15.18 (Homebrew)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Data for Name: automotive_departments; Type: TABLE DATA; Schema: public; Owner: -
--

SET SESSION AUTHORIZATION DEFAULT;

ALTER TABLE public.automotive_departments DISABLE TRIGGER ALL;

COPY public.automotive_departments (id, code, name, description, "order", is_system, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.automotive_departments ENABLE TRIGGER ALL;

--
-- Data for Name: tenants; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.tenants DISABLE TRIGGER ALL;

COPY public.tenants (id, parent_tenant_id, type, name, slug, custom_domain, is_reseller, is_active, settings, branding, feature_flags, created_at, updated_at, deleted_at, company_name, data_retention_days, physical_address, privacy_policy_url, require_double_opt_in, tracking_disclosure, unsubscribe_url, company_size, industry, website, billing_email, phone, support_email, default_quote_template_id, default_invoice_template_id) FROM stdin;
d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	\N	client	NSA Security Consultants	nsa-security	\N	f	t	{"security": {"quoteIntakeEmail": "quotes@nsasa.co.za", "autoParseQuoteRequests": false}}	{"primaryColor": "#183f70"}	{}	2026-05-18 14:30:02.397	2026-05-20 07:17:35.287	\N	\N	365	\N	\N	f	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N
\.


ALTER TABLE public.tenants ENABLE TRIGGER ALL;

--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.users DISABLE TRIGGER ALL;

COPY public.users (id, email, password_hash, first_name, last_name, avatar, is_active, last_login_at, created_at, updated_at, reset_token, reset_token_expiry, preferences, deletion_scheduled_at, deletion_requested_at) FROM stdin;
35ce2d92-214f-4302-8fda-6b136bb35bd4	joseph@zorah.ai	$2b$12$BYkBqaKoOBLVZGpit8l8huh2a.q5/XprtYPwnVXglMs2fDN98YUPe	Joseph	Owner	\N	t	2026-05-19 21:39:59.672	2026-05-18 14:30:02.397	2026-05-20 07:25:44.109	\N	\N	{"theme": "dark"}	\N	\N
\.


ALTER TABLE public.users ENABLE TRIGGER ALL;

--
-- Data for Name: branches; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.branches DISABLE TRIGGER ALL;

COPY public.branches (id, tenant_id, name, code, description, address, city, province, postal_code, country, latitude, longitude, phone, email, brands, business_hours, timezone, manager_id, is_active, settings, created_by, created_at, updated_at, deleted_at, billing_email, support_email) FROM stdin;
4834b2a8-730b-483b-a672-c262e18e8e66	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	NSA Johannesburg HQ	JHB-HQ	\N	\N	\N	\N	\N	ZA	\N	\N	\N	\N	{}	{}	Africa/Johannesburg	\N	t	{}	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 16:17:38.66	2026-05-18 16:17:38.66	\N	\N	\N
\.


ALTER TABLE public.branches ENABLE TRIGGER ALL;

--
-- Data for Name: brand_identities; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.brand_identities DISABLE TRIGGER ALL;

COPY public.brand_identities (id, tenant_id, name, is_default, logos, colors, typography, voice, email_signature, social_handles, legal_disclaimer, privacy_notice, branch_id, logo_analysis, created_at, updated_at, created_by) FROM stdin;
\.


ALTER TABLE public.brand_identities ENABLE TRIGGER ALL;

--
-- Data for Name: email_templates; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.email_templates DISABLE TRIGGER ALL;

COPY public.email_templates (id, tenant_id, branch_id, department_id, name, subject, description, html, text, json, branding, type, is_active, is_default, created_by, created_at, updated_at, brand_id) FROM stdin;
\.


ALTER TABLE public.email_templates ENABLE TRIGGER ALL;

--
-- Data for Name: campaigns; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.campaigns DISABLE TRIGGER ALL;

COPY public.campaigns (id, tenant_id, branch_id, department_id, template_id, name, description, type, metadata, channels, social_content, segmentation, status, scheduled_for, started_at, completed_at, total_recipients, sent_count, delivered_count, opened_count, clicked_count, bounced_count, complained_count, failed_count, created_by, created_at, updated_at, brand_id) FROM stdin;
\.


ALTER TABLE public.campaigns ENABLE TRIGGER ALL;

--
-- Data for Name: ab_tests; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.ab_tests DISABLE TRIGGER ALL;

COPY public.ab_tests (id, tenant_id, campaign_id, name, hypothesis, primary_metric, secondary_metrics, confidence_level, duration_type, duration_value, min_sample_size, auto_select_winner, send_winner_to_remaining, status, started_at, completed_at, winner_id, created_at, updated_at, created_by) FROM stdin;
\.


ALTER TABLE public.ab_tests ENABLE TRIGGER ALL;

--
-- Data for Name: ab_test_variants; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.ab_test_variants DISABLE TRIGGER ALL;

COPY public.ab_test_variants (id, test_id, name, is_control, percentage, subject, preview_text, content, sent, delivered, opened, clicked, converted, bounced, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.ab_test_variants ENABLE TRIGGER ALL;

--
-- Data for Name: accessory_catalog; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.accessory_catalog DISABLE TRIGGER ALL;

COPY public.accessory_catalog (id, tenant_id, name, description, category, default_price, makes, is_active, sort_order, created_at) FROM stdin;
\.


ALTER TABLE public.accessory_catalog ENABLE TRIGGER ALL;

--
-- Data for Name: chatwoot_connections; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.chatwoot_connections DISABLE TRIGGER ALL;

COPY public.chatwoot_connections (id, tenant_id, name, base_url, account_id, api_access_token, webhook_secret, webhook_url, status, last_sync_at, last_error, error_count, created_at, updated_at, created_by, is_active, webhook_configured) FROM stdin;
\.


ALTER TABLE public.chatwoot_connections ENABLE TRIGGER ALL;

--
-- Data for Name: contacts; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.contacts DISABLE TRIGGER ALL;

COPY public.contacts (id, tenant_id, first_name, last_name, email, phone, mobile, email_normalized, phone_normalized, mobile_normalized, job_title, department, address_line_1, address_line_2, city, state, postal_code, country, linkedin_url, twitter_handle, lifecycle_stage, lead_score, lead_score_breakdown, lead_score_updated_at, source, owner_id, company_id, custom_fields, tags, last_activity_at, created_by, created_at, updated_at, deleted_at, bounce_count, do_not_call, do_not_email, email_consent, email_consent_date, email_consent_ip, email_consent_source, last_bounced_at, unsubscribe_reason, unsubscribed_at, total_revenue, outstanding_balance, quote_value_pending, paid_bookings_total, deal_pipeline_value, active_sequences_count, financial_metrics_updated_at, primary_branch_id, customer_since, current_vehicle_id, contact_type) FROM stdin;
84d5653c-d416-48d0-84b1-d5bec8edfeec	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Thabo	Mokoena	thabo.mokoena@nsa-contractors.local	\N	+27 81 000 0100	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	lead	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	4834b2a8-730b-483b-a672-c262e18e8e66	\N	\N	contractor
8c193b95-85a9-43ce-9580-0422be560b09	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Anna	van der Merwe	anna.vandermerwe@nsa-contractors.local	\N	+27 82 379 0109	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	lead	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	4834b2a8-730b-483b-a672-c262e18e8e66	\N	\N	contractor
754866e6-8a93-45c0-a1df-325f82a05d89	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Sipho	Dlamini	sipho.dlamini@nsa-contractors.local	\N	+27 83 748 0118	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	lead	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	4834b2a8-730b-483b-a672-c262e18e8e66	\N	\N	contractor
f51e5969-f90f-40d3-b544-0f79aef2bfa0	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Lerato	Mahlangu	lerato.mahlangu@nsa-contractors.local	\N	+27 84 117 0127	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	lead	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	4834b2a8-730b-483b-a672-c262e18e8e66	\N	\N	contractor
73bc0b54-fb3d-4ff3-b527-84ae8dce454c	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Pieter	Botha	pieter.botha@nsa-contractors.local	\N	+27 81 486 0136	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	lead	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	4834b2a8-730b-483b-a672-c262e18e8e66	\N	\N	contractor
a5f76051-6509-4267-af9e-5fb535c83be6	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Mandla	Khumalo	mandla.khumalo@nsa-contractors.local	\N	+27 82 855 0145	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	lead	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	4834b2a8-730b-483b-a672-c262e18e8e66	\N	\N	contractor
2609bf52-f643-4229-b44f-b820335f584c	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Bongani	Zulu	bongani.zulu@nsa-contractors.local	\N	+27 83 224 0154	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	lead	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	4834b2a8-730b-483b-a672-c262e18e8e66	\N	\N	contractor
cc79f666-23f3-4904-bcf5-8e3a557cc8dd	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Johan	du Toit	johan.dutoit@nsa-contractors.local	\N	+27 84 593 0163	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	lead	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	4834b2a8-730b-483b-a672-c262e18e8e66	\N	\N	contractor
48f262d8-33d2-4310-8ae9-663a8aebc9fe	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Karabo	Sithole	karabo.sithole@nsa-contractors.local	\N	+27 81 963 0173	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	lead	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	4834b2a8-730b-483b-a672-c262e18e8e66	\N	\N	contractor
a2a01ca3-4f38-4927-9638-ac0712c7db3e	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Hendrik	Nel	hendrik.nel@nsa-contractors.local	\N	+27 82 332 0182	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	lead	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	4834b2a8-730b-483b-a672-c262e18e8e66	\N	\N	contractor
34caea85-0f0f-41b8-828d-5ce3d0c5382c	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Nomvula	Ndlovu	nomvula.ndlovu@nsa-contractors.local	\N	+27 83 701 0191	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	lead	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	4834b2a8-730b-483b-a672-c262e18e8e66	\N	\N	contractor
55c7dcd6-b9f8-479d-9dee-72f448ed5b27	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Tshepo	Mthembu	tshepo.mthembu@nsa-contractors.local	\N	+27 84 070 0200	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	lead	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	4834b2a8-730b-483b-a672-c262e18e8e66	\N	\N	contractor
e0dd4ca1-5212-44bd-99ac-befd1f1afd1d	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Reinette	Kruger	reinette.kruger@nsa-contractors.local	\N	+27 81 449 0209	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	lead	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	4834b2a8-730b-483b-a672-c262e18e8e66	\N	\N	contractor
99238fe0-7371-4fa7-9137-289280a81bf2	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Sibusiso	Maseko	sibusiso.maseko@nsa-contractors.local	\N	+27 82 818 0218	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	lead	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	4834b2a8-730b-483b-a672-c262e18e8e66	\N	\N	contractor
f2de0b01-e171-49a3-afe9-81ef5aac389e	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Andries	Pretorius	andries.pretorius@nsa-contractors.local	\N	+27 83 187 0227	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	lead	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	4834b2a8-730b-483b-a672-c262e18e8e66	\N	\N	contractor
239ba064-8c03-45f2-9f2f-0437c5f756c1	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Naledi	Mokwena	naledi.mokwena@nsa-contractors.local	\N	+27 84 557 0237	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	lead	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	4834b2a8-730b-483b-a672-c262e18e8e66	\N	\N	contractor
c66b6830-c263-4b7a-9790-68ee5b63592c	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Refilwe	Ngcobo	refilwe.ngcobo@nsa-contractors.local	\N	+27 81 926 0246	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	lead	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	4834b2a8-730b-483b-a672-c262e18e8e66	\N	\N	contractor
fe58227b-7e1f-4a05-958b-2afcfcc31d07	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Jacques	Steyn	jacques.steyn@nsa-contractors.local	\N	+27 82 295 0255	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	lead	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	4834b2a8-730b-483b-a672-c262e18e8e66	\N	\N	contractor
8f6a0cca-7166-4f46-8fe9-8a14a50b0914	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Zinhle	Ngubane	zinhle.ngubane@nsa-contractors.local	\N	+27 83 664 0264	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	lead	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	4834b2a8-730b-483b-a672-c262e18e8e66	\N	\N	contractor
3e1be741-5bc4-439c-a6dc-f94bac46e229	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Kagiso	Tau	kagiso.tau@nsa-contractors.local	\N	+27 84 033 0273	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	lead	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	4834b2a8-730b-483b-a672-c262e18e8e66	\N	\N	contractor
c1623288-6887-44c0-9243-96c203d341f4	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Lindiwe	Mahlangu	lindiwe.mahlangu@sandtonmall.co.za	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	customer	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:30:48.597	2026-05-18 20:30:48.597	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	\N	\N	\N	client
9d562752-58d8-4718-b44a-3f5506aaa99d	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Charlotte	Williams	c.williams@auditfirm.co.za	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	customer	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:30:48.597	2026-05-18 20:30:48.597	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	\N	\N	\N	client
434631cc-917b-403e-9b4a-3e53c872ec1d	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Ambassador	van Heerden	mvanheerden@embassy.gov	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	customer	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:30:48.597	2026-05-18 20:30:48.597	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	\N	\N	\N	client
6a6c3106-eafb-4b54-a5a3-fc90c153f73e	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Reza	Patel	reza.patel@discoveryhealth.co.za	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	lead	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 21:46:43.48	2026-05-18 21:46:43.48	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	\N	\N	\N	client
6eca1b37-efda-42c7-89bd-f4e0d15cc9fe	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Hilton	Sandton	security.manager@hilton-sandton.co.za	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	lead	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 21:46:43.48	2026-05-18 21:46:43.48	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	\N	\N	\N	client
794055df-9c79-4d15-ae70-27ee06060c1a	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Karien	Geyser	kgeyser@joburgstadium.co.za	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	customer	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 09:37:37.052	2026-05-19 09:37:37.052	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	\N	\N	\N	client
62df8b39-536b-4ec7-a5e1-c81c8fa50eb2	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Sandile	Mbeki	smbeki@absa.co.za	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	customer	0	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 09:37:37.052	2026-05-19 09:37:37.052	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	\N	\N	\N	\N	client
2e212679-f1ef-4f12-b878-2b62fdcb66f2	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Marcus	Steward	marcus.steward@techcorp.co.za	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	customer	18	{"fit": 10, "total": 18, "value": 0, "intent": 8, "recency": 0, "signals": ["active_deal", "lifecycle_customer"], "negative": 0, "engagement": 0, "calculatedAt": "2026-05-20T07:09:47.310Z"}	2026-05-20 07:09:47.377	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:30:48.597	2026-05-20 07:09:47.379	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	2026-05-20 07:09:46.325	\N	\N	\N	client
336b1024-d2db-4165-a3ac-26bce90a25ee	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Riaan	Coetzee	rcoetzee@gov.za	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	customer	18	{"fit": 10, "total": 18, "value": 0, "intent": 8, "recency": 0, "signals": ["active_deal", "lifecycle_customer"], "negative": 0, "engagement": 0, "calculatedAt": "2026-05-19T10:56:39.398Z"}	2026-05-19 10:56:39.421	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 09:37:37.052	2026-05-19 10:56:39.424	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	2026-05-19 10:56:38.418	\N	\N	\N	client
df692a6a-3aeb-47ac-b1d5-8885ff67d566	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Reza	Patel	reza.patel@hilton.com	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	customer	18	{"fit": 10, "total": 18, "value": 0, "intent": 8, "recency": 0, "signals": ["active_deal", "lifecycle_customer"], "negative": 0, "engagement": 0, "calculatedAt": "2026-05-19T16:43:08.887Z"}	2026-05-19 16:43:08.911	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	\N	{}	{}	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:30:48.597	2026-05-19 16:43:08.913	\N	0	f	f	f	\N	\N	\N	\N	\N	\N	0.00	0.00	0.00	0.00	0.00	0	2026-05-19 16:43:07.933	\N	\N	\N	client
\.


ALTER TABLE public.contacts ENABLE TRIGGER ALL;

--
-- Data for Name: email_connections; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.email_connections DISABLE TRIGGER ALL;

COPY public.email_connections (id, tenant_id, user_id, name, email_address, provider, access_token, refresh_token, token_expires_at, imap_host, imap_port, smtp_host, smtp_port, username, password, use_tls, status, last_sync_at, last_error, error_count, is_default, sync_enabled, sync_from_date, created_at, updated_at, created_by, scope, branch_id, department_id) FROM stdin;
\.


ALTER TABLE public.email_connections ENABLE TRIGGER ALL;

--
-- Data for Name: conversations; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.conversations DISABLE TRIGGER ALL;

COPY public.conversations (id, tenant_id, channel, status, subject, contact_id, assigned_to, last_message_at, unread_count, created_at, updated_at, sender_email, sender_phone, sender_name, email_connection_id, email_thread_id, last_email_id, chatwoot_connection_id, external_conversation_id, external_inbox_id, external_provider, deleted_at, deleted_by, branch_id, department_id) FROM stdin;
10c1b550-49ff-4c4c-9dec-0c3b57a1747c	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	email	pending	Close protection — Discovery weekend function	6a6c3106-eafb-4b54-a5a3-fc90c153f73e	\N	\N	0	2026-05-19 10:20:12.255	2026-05-19 10:20:12.255	reza.patel@discoveryhealth.co.za	\N	Reza Patel	\N	\N	\N	\N	seed-discovery-health-1779178812273	\N	\N	\N	\N	\N	\N
9de375ac-e888-4d9d-ba51-901b3f1787e2	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	email	pending	Unarmed perimeter cover — Pretoria mission	434631cc-917b-403e-9b4a-3e53c872ec1d	\N	\N	0	2026-05-19 10:20:12.255	2026-05-19 10:20:12.255	mvanheerden@embassy.gov	\N	M. van Heerden	\N	\N	\N	\N	seed-pretoria-embassy-1779178812277	\N	\N	\N	\N	\N	\N
8711be8e-47b6-45f6-a2cf-502c711fc26c	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	email	pending	VIP stay cover — confirmation	6eca1b37-efda-42c7-89bd-f4e0d15cc9fe	\N	\N	0	2026-05-19 10:20:12.255	2026-05-19 10:20:12.255	security.manager@hilton-sandton.co.za	\N	Hilton Sandton Security	\N	\N	\N	\N	seed-hilton-vip-stay-1779178812279	\N	\N	\N	\N	\N	\N
dd2891a9-5940-4a20-8204-fdcb854c5aa2	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	email	pending	Quote request — 6 armed guards, 12 June gala	\N	\N	\N	0	2026-05-19 10:20:12.255	2026-05-19 10:20:12.255	sarah@acmeevents.co.za	\N	Sarah Williams	\N	\N	\N	\N	seed-acme-events-1779178812264	\N	\N	\N	\N	\N	\N
\.


ALTER TABLE public.conversations ENABLE TRIGGER ALL;

--
-- Data for Name: pipelines; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.pipelines DISABLE TRIGGER ALL;

COPY public.pipelines (id, tenant_id, name, description, is_default, is_active, created_by, created_at, updated_at, deleted_at) FROM stdin;
76731e3b-ad9a-4807-afed-8c150df4a0db	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Security Operations	Inquiry → Quote → Confirm → Staff → Run → Complete	t	t	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 16:17:38.66	2026-05-18 16:17:38.66	\N
\.


ALTER TABLE public.pipelines ENABLE TRIGGER ALL;

--
-- Data for Name: pipeline_stages; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.pipeline_stages DISABLE TRIGGER ALL;

COPY public.pipeline_stages (id, pipeline_id, name, "order", probability, color, is_won, is_lost, created_at, updated_at) FROM stdin;
d27e2196-6e45-4dce-9e92-402227df06d4	76731e3b-ad9a-4807-afed-8c150df4a0db	Inquiry	1	10	#6b7280	f	f	2026-05-18 16:17:38.66	2026-05-18 16:17:38.66
b80a3d55-dcbc-4b53-962d-df62b5490e96	76731e3b-ad9a-4807-afed-8c150df4a0db	Quoted	2	30	#3b82f6	f	f	2026-05-18 16:17:38.66	2026-05-18 16:17:38.66
aa98f055-4d90-4f81-9fb6-ae8073976c48	76731e3b-ad9a-4807-afed-8c150df4a0db	Confirmed	3	60	#8b5cf6	f	f	2026-05-18 16:17:38.66	2026-05-18 16:17:38.66
3c409720-3f06-4b48-81e3-bdce4d6ca996	76731e3b-ad9a-4807-afed-8c150df4a0db	Staffed	4	80	#f59e0b	f	f	2026-05-18 16:17:38.66	2026-05-18 16:17:38.66
8a069c47-4772-468c-9d9b-dd7857043998	76731e3b-ad9a-4807-afed-8c150df4a0db	In Progress	5	90	#10b981	f	f	2026-05-18 16:17:38.66	2026-05-18 16:17:38.66
9bd188b0-533f-4570-ae33-db5e29a8efaf	76731e3b-ad9a-4807-afed-8c150df4a0db	Completed	6	100	#059669	t	f	2026-05-18 16:17:38.66	2026-05-18 16:17:38.66
0e6b341f-e875-4b9c-addc-61a823ff62cf	76731e3b-ad9a-4807-afed-8c150df4a0db	Cancelled	7	0	#9ca3af	f	t	2026-05-19 18:13:23.626	2026-05-19 18:13:23.626
\.


ALTER TABLE public.pipeline_stages ENABLE TRIGGER ALL;

--
-- Data for Name: products; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.products DISABLE TRIGGER ALL;

COPY public.products (id, tenant_id, name, sku, description, category, billing_type, base_price, cost, tax_rate, currency, primary_unit, per_unit, minimum_quantity, maximum_quantity, quantity_step, minimum_total, maximum_total, quantity_tiers, quantity_tier_mode, is_active, custom_fields, image_url, created_by, created_at, updated_at, deleted_at) FROM stdin;
\.


ALTER TABLE public.products ENABLE TRIGGER ALL;

--
-- Data for Name: vehicles; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.vehicles DISABLE TRIGGER ALL;

COPY public.vehicles (id, tenant_id, branch_id, vin, stock_number, registration_no, make, model, variant, year, body_type, engine_size, engine_code, fuel_type, transmission, drivetrain, seats, doors, mileage, mileage_unit, exterior_color, interior_color, cost_price, list_price, sale_price, currency, status, condition, features, accessories, description, notes, has_service_history, purchase_date, sold_date, arrival_date, source, source_id, sold_to_contact_id, created_by, created_at, updated_at, deleted_at) FROM stdin;
\.


ALTER TABLE public.vehicles ENABLE TRIGGER ALL;

--
-- Data for Name: deals; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.deals DISABLE TRIGGER ALL;

COPY public.deals (id, tenant_id, name, contact_id, company_id, created_at, updated_at, actual_close_date, created_by, currency, custom_fields, pipeline_fields, deleted_at, description, expected_close_date, is_lost, is_won, lost_reason, owner_id, pipeline_id, probability, stage_entered_at, stage_id, stage_order, tags, value, product_id, product_quantity, product_variable_values, product_calculation, vehicle_id, branch_id) FROM stdin;
085f13af-6023-4382-9a35-d1b827a94d26	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Sandton Mall Loss Prevention	c1623288-6887-44c0-9243-96c203d341f4	\N	2026-05-19 10:20:11.488	2026-05-20 07:09:45.296	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	ZAR	{}	{}	\N	Quoted last week. Standing retail security at flagship mall.	2026-06-01 22:00:00	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	76731e3b-ad9a-4807-afed-8c150df4a0db	\N	2026-05-19 10:20:11.488	b80a3d55-dcbc-4b53-962d-df62b5490e96	0	{}	144000.00	\N	\N	\N	\N	\N	4834b2a8-730b-483b-a672-c262e18e8e66
f7ed7bf6-6dd6-45b8-a62c-0cf3baf40340	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Joburg Stadium — Saturday Concert	794055df-9c79-4d15-ae70-27ee06060c1a	\N	2026-05-19 10:20:11.488	2026-05-20 07:09:45.297	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	ZAR	{}	{}	\N	Stadium event security. Single 14-hour shift.	2026-06-05 22:00:00	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	76731e3b-ad9a-4807-afed-8c150df4a0db	\N	2026-05-19 10:20:11.488	b80a3d55-dcbc-4b53-962d-df62b5490e96	1	{}	84000.00	\N	\N	\N	\N	\N	4834b2a8-730b-483b-a672-c262e18e8e66
b5e73fd2-41be-4878-bf7d-133d074e7164	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Hilton Sandton VIP Stay	df692a6a-3aeb-47ac-b1d5-8885ff67d566	\N	2026-05-19 10:20:11.488	2026-05-19 16:43:06.85	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	ZAR	{}	{}	\N	Confirmed. Inbound visiting dignitary; close protection cover.	2026-05-25 22:00:00	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	76731e3b-ad9a-4807-afed-8c150df4a0db	\N	2026-05-19 16:43:06.799	8a069c47-4772-468c-9d9b-dd7857043998	1	{}	76800.00	\N	\N	\N	\N	\N	4834b2a8-730b-483b-a672-c262e18e8e66
c18c00a5-6808-4262-87b3-b6be0d522aad	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Pretoria Embassy Cover	434631cc-917b-403e-9b4a-3e53c872ec1d	\N	2026-05-19 10:20:11.488	2026-05-19 16:43:06.826	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	ZAR	{}	{}	\N	Live deployment. Embassy perimeter + close protection cover for the week.	2026-05-30 22:00:00	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	76731e3b-ad9a-4807-afed-8c150df4a0db	\N	2026-05-19 10:20:11.488	8a069c47-4772-468c-9d9b-dd7857043998	0	{}	132000.00	\N	\N	\N	\N	\N	4834b2a8-730b-483b-a672-c262e18e8e66
80b85df3-c0a9-4c72-9710-2508bc7691a6	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Mining Site Audit Escort	9d562752-58d8-4718-b44a-3f5506aaa99d	\N	2026-05-19 10:20:11.488	2026-05-19 16:43:12.761	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	ZAR	{}	{}	\N	Staffed. Audit team arriving on site for 4-day inspection.	2026-05-23 22:00:00	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	76731e3b-ad9a-4807-afed-8c150df4a0db	\N	2026-05-19 10:20:11.488	3c409720-3f06-4b48-81e3-bdce4d6ca996	0	{}	96000.00	\N	\N	\N	\N	\N	4834b2a8-730b-483b-a672-c262e18e8e66
31623031-0e0c-4eab-8246-0e8ec585e02d	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	ABSA Tower Q3 Reception	62df8b39-536b-4ec7-a5e1-c81c8fa50eb2	\N	2026-05-19 10:20:11.488	2026-05-19 16:43:12.764	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	ZAR	{}	{}	\N	Week-long day cover at corporate HQ. Lobby + concierge support.	2026-06-15 22:00:00	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	76731e3b-ad9a-4807-afed-8c150df4a0db	\N	2026-05-19 10:20:11.488	3c409720-3f06-4b48-81e3-bdce4d6ca996	2	{}	168000.00	\N	\N	\N	\N	\N	4834b2a8-730b-483b-a672-c262e18e8e66
db4ea4f9-0df2-44c5-94d9-aa9c25840920	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Magistrate's Court — Court Day Cover	336b1024-d2db-4165-a3ac-26bce90a25ee	\N	2026-05-19 10:20:11.488	2026-05-19 16:43:12.764	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	ZAR	{}	{}	\N	2-day court cover. Armed guards at perimeter, unarmed at internal posts.	2026-06-22 22:00:00	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	76731e3b-ad9a-4807-afed-8c150df4a0db	\N	2026-05-19 10:20:11.488	3c409720-3f06-4b48-81e3-bdce4d6ca996	3	{}	48000.00	\N	\N	\N	\N	\N	4834b2a8-730b-483b-a672-c262e18e8e66
36ed8fe8-9c91-45bf-8a69-3c250f9afae5	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	TechCorp Annual Conference Security	2e212679-f1ef-4f12-b878-2b62fdcb66f2	\N	2026-05-19 10:20:11.488	2026-05-20 07:09:45.288	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	ZAR	{}	{}	\N	New inbound enquiry — large corporate event, exact requirements not yet confirmed.	2026-06-08 22:00:00	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	76731e3b-ad9a-4807-afed-8c150df4a0db	\N	2026-05-20 07:09:45.271	aa98f055-4d90-4f81-9fb6-ae8073976c48	1	{}	28800.00	\N	\N	\N	\N	\N	4834b2a8-730b-483b-a672-c262e18e8e66
\.


ALTER TABLE public.deals ENABLE TRIGGER ALL;

--
-- Data for Name: promotions; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.promotions DISABLE TRIGGER ALL;

COPY public.promotions (id, tenant_id, code, name, description, type, value, min_purchase, max_discount, starts_at, ends_at, usage_limit, usage_count, per_customer_limit, product_ids, is_active, created_by, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.promotions ENABLE TRIGGER ALL;

--
-- Data for Name: quote_templates; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.quote_templates DISABLE TRIGGER ALL;

COPY public.quote_templates (id, tenant_id, name, description, is_default, is_active, pdf_layout, branding, default_terms, default_notes, default_validity_days, default_currency, default_tax_rate, default_discount, default_line_items, payment_instructions, usage_count, created_by, created_at, updated_at, applicable_to) FROM stdin;
\.


ALTER TABLE public.quote_templates ENABLE TRIGGER ALL;

--
-- Data for Name: invoices; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.invoices DISABLE TRIGGER ALL;

COPY public.invoices (id, tenant_id, invoice_number, quote_id, booking_id, deal_id, company_id, contact_id, invoice_type, vehicle_id, branch_id, repair_order_id, mileage_in, mileage_out, technician_id, billing_name, billing_email, billing_address, status, issue_date, due_date, paid_at, subtotal, tax_amount, discount, total, currency, amount_paid, amount_due, promotion_id, promotion_code, promotion_discount, notes, internal_notes, terms, payment_instructions, public_token, public_token_expires_at, pdf_key, pdf_generated_at, sent_at, viewed_at, conversation_id, last_reminder_sent_at, reminder_count, template_id, finalized_at, finalized_by, owner_id, created_by, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.invoices ENABLE TRIGGER ALL;

--
-- Data for Name: quotes; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.quotes DISABLE TRIGGER ALL;

COPY public.quotes (id, tenant_id, quote_number, deal_id, company_id, contact_id, type, vehicle_id, branch_id, status, valid_until, subtotal, tax_amount, discount, total, currency, terms, notes, sent_at, viewed_at, responded_at, owner_id, created_by, created_at, updated_at, deleted_at, pdf_generated_at, pdf_key, pdf_version, public_token, public_token_expires_at, template_id, price_locked, price_locked_at, price_locked_by, last_price_change, rejection_reason, rejection_category, responded_by_email, responded_by_name, conversation_id, invoice_id) FROM stdin;
efcaad2b-4fe4-42e0-8a2a-7ce6abd6a715	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Q-2026-0001	b5e73fd2-41be-4878-bf7d-133d074e7164	\N	6eca1b37-efda-42c7-89bd-f4e0d15cc9fe	\N	\N	\N	draft	2026-05-26 08:20:12.284	46800.00	7020.00	0.00	53820.00	ZAR	\N	\N	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 10:20:12.255	2026-05-19 10:20:12.255	\N	\N	\N	0	\N	\N	\N	f	\N	\N	\N	\N	\N	\N	\N	\N	\N
60642f2a-9f76-4be7-80ff-af15b772235e	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Q-2026-0002	\N	\N	\N	\N	\N	\N	draft	2026-05-26 08:35:11.022	18000.00	2700.00	0.00	20700.00	ZAR	\N	Pricing notes: Minimum shift applied: 12h billed for 8h requested (Armed guard)\n\nSource enquiry: Hi Joseph, this is Sarah at Acme Events Co. (sarah@acmeevents.co.za, 011-555-0123). We need 6 armed guards for our annual gala at the Sandton Convention Centre on 12 June 2026, from 6pm to 2am. Please send through a quote at your earliest convenience.	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 08:35:11.056	2026-05-19 08:35:11.056	\N	\N	\N	0	\N	\N	\N	f	\N	\N	\N	\N	\N	\N	\N	\N	\N
5377d79e-9502-4d80-8e27-294ca99ec565	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Q-2026-0004	\N	\N	\N	\N	\N	\N	draft	2026-05-26 16:27:37.916	18000.00	2700.00	0.00	20700.00	ZAR	\N	Pricing notes: Minimum shift applied: 12h billed for 8h requested (Armed guard)\n\nSource enquiry: Hi Joseph, this is Sarah at Acme Events Co. (sarah@acmeevents.co.za, 011-555-0123). We need 6 armed guards for our annual gala at the Sandton Convention Centre on 12 June 2026, from 6pm to 2am. Please send through a quote at your earliest convenience.	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 16:27:37.948	2026-05-19 16:27:37.948	\N	\N	\N	0	\N	\N	\N	f	\N	\N	\N	\N	\N	\N	\N	\N	\N
73b0ef14-1f99-4caa-8473-c38cc1717cb6	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Q-2026-0003	\N	\N	\N	\N	\N	\N	draft	2026-05-26 09:42:36.224	18000.00	2700.00	0.00	20700.00	ZAR	\N	Pricing notes: Minimum shift applied: 12h billed for 8h requested (Armed guard)\n\nSource enquiry: Hi Joseph, this is Sarah at Acme Events Co. (sarah@acmeevents.co.za, 011-555-0123). We need 6 armed guards for our annual gala at the Sandton Convention Centre on 12 June 2026, from 6pm to 2am. Please send through a quote at your earliest convenience.	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 09:42:36.263	2026-05-19 09:42:36.263	\N	\N	\N	0	\N	\N	\N	f	\N	\N	\N	\N	\N	\N	\N	\N	\N
4107d6e3-e54d-4cd9-80de-182ead6de0fa	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Q-2026-0005	\N	\N	\N	\N	\N	\N	draft	2026-05-27 07:09:06.331	18000.00	2700.00	0.00	20700.00	ZAR	\N	Pricing notes: Minimum shift applied: 12h billed for 8h requested (Armed guard)\n\nSource enquiry: Hi Joseph, this is Sarah at Acme Events Co. (sarah@acmeevents.co.za, 011-555-0123). We need 6 armed guards for our annual gala at the Sandton Convention Centre on 12 June 2026, from 6pm to 2am. Please send through a quote at your earliest convenience.	\N	\N	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-20 07:09:06.363	2026-05-20 07:09:06.363	\N	\N	\N	0	\N	\N	\N	f	\N	\N	\N	\N	\N	\N	\N	\N	\N
\.


ALTER TABLE public.quotes ENABLE TRIGGER ALL;

--
-- Data for Name: activities; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.activities DISABLE TRIGGER ALL;

COPY public.activities (id, tenant_id, subject, contact_id, created_at, updated_at, deal_id, assigned_to_id, call_direction, call_duration, call_outcome, company_id, completed_at, created_by, deleted_at, description, due_date, meeting_end_time, meeting_link, meeting_location, meeting_start_time, meeting_status, owner_id, phone_number, priority, type, quote_id, quote_event_type, invoice_id, invoice_event_type, deal_event_type, booking_event_type, conversation_id, completion_type, required_document_label, completion_email_to, attachments, recurrence_frequency, recurrence_day_of_week, recurrence_day_of_month, recurrence_interval, recurrence_unit, recurrence_end_date, recurrence_parent_id, recurrence_index) FROM stdin;
\.


ALTER TABLE public.activities ENABLE TRIGGER ALL;

--
-- Data for Name: agent_conversations; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.agent_conversations DISABLE TRIGGER ALL;

COPY public.agent_conversations (id, tenant_id, user_id, context_type, context_id, messages, total_tokens, total_cost, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.agent_conversations ENABLE TRIGGER ALL;

--
-- Data for Name: ai_generations; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.ai_generations DISABLE TRIGGER ALL;

COPY public.ai_generations (id, tenant_id, type, provider, model, prompt, parameters, status, result, error, cost, tokens, brand_id, brand_score, campaign_id, vehicle_id, created_at, updated_at, created_by) FROM stdin;
\.


ALTER TABLE public.ai_generations ENABLE TRIGGER ALL;

--
-- Data for Name: ai_usage; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.ai_usage DISABLE TRIGGER ALL;

COPY public.ai_usage (id, tenant_id, period_start, period_end, image_generations, copy_generations, agent_messages, image_cost, copy_cost, agent_cost, total_cost, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.ai_usage ENABLE TRIGGER ALL;

--
-- Data for Name: api_keys; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.api_keys DISABLE TRIGGER ALL;

COPY public.api_keys (id, tenant_id, created_by_id, name, key_prefix, key_hash, key_suffix, environment, scopes, last_used_at, expires_at, revoked_at, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.api_keys ENABLE TRIGGER ALL;

--
-- Data for Name: contact_groups; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.contact_groups DISABLE TRIGGER ALL;

COPY public.contact_groups (id, tenant_id, name, description, color, "order", type, filter_criteria, created_by, created_at, updated_at, deleted_at) FROM stdin;
\.


ALTER TABLE public.contact_groups ENABLE TRIGGER ALL;

--
-- Data for Name: group_automations; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.group_automations DISABLE TRIGGER ALL;

COPY public.group_automations (id, tenant_id, group_id, name, description, is_active, trigger_type, action_type, action_config, created_by, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.group_automations ENABLE TRIGGER ALL;

--
-- Data for Name: automation_executions; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.automation_executions DISABLE TRIGGER ALL;

COPY public.automation_executions (id, automation_id, contact_id, status, error_message, executed_at, completed_at, metadata) FROM stdin;
\.


ALTER TABLE public.automation_executions ENABLE TRIGGER ALL;

--
-- Data for Name: automotive_positions; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.automotive_positions DISABLE TRIGGER ALL;

COPY public.automotive_positions (id, department_id, code, name, description, level, is_system, "order", created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.automotive_positions ENABLE TRIGGER ALL;

--
-- Data for Name: meeting_types; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.meeting_types DISABLE TRIGGER ALL;

COPY public.meeting_types (id, tenant_id, user_id, name, slug, description, duration, color, buffer_before, buffer_after, max_bookings_per_day, min_notice, max_advance, is_active, location_type, location_details, created_at, updated_at, slot_interval, availability_override, booking_mode, product_id, payment_required, deposit_type, deposit_amount, allow_pay_later, min_attendees, max_attendees, per_attendee_variable, allow_custom_duration, duration_options) FROM stdin;
\.


ALTER TABLE public.meeting_types ENABLE TRIGGER ALL;

--
-- Data for Name: bookings; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.bookings DISABLE TRIGGER ALL;

COPY public.bookings (id, tenant_id, meeting_type_id, host_user_id, status, start_time, end_time, timezone, guest_name, guest_email, guest_phone, guest_notes, meeting_link, location, contact_id, company_id, deal_id, cancelled_at, cancelled_by, cancellation_reason, reminder_sent, created_at, updated_at, cancel_token, reminder_1h_sent_at, reminder_24h_sent_at, reschedule_token, google_event_id, zoom_meeting_id, booking_mode, calculated_price, deposit_amount, paid_amount, currency, payment_status, number_of_attendees, attendee_details, actual_duration, product_variable_values, quote_id, invoice_id) FROM stdin;
\.


ALTER TABLE public.bookings ENABLE TRIGGER ALL;

--
-- Data for Name: branch_staff; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.branch_staff DISABLE TRIGGER ALL;

COPY public.branch_staff (id, branch_id, user_id, is_primary, position_id, start_date, end_date, assigned_by, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.branch_staff ENABLE TRIGGER ALL;

--
-- Data for Name: brand_assets; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.brand_assets DISABLE TRIGGER ALL;

COPY public.brand_assets (id, tenant_id, brand_id, name, type, category, file_url, thumbnail_url, file_size, mime_type, metadata, tags, dominant_colors, analysis, created_at, updated_at, created_by) FROM stdin;
\.


ALTER TABLE public.brand_assets ENABLE TRIGGER ALL;

--
-- Data for Name: calendar_connections; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.calendar_connections DISABLE TRIGGER ALL;

COPY public.calendar_connections (id, user_id, tenant_id, provider, access_token, refresh_token, token_expires_at, calendar_id, sync_enabled, check_conflicts, create_events, email, last_synced_at, status, last_error, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.calendar_connections ENABLE TRIGGER ALL;

--
-- Data for Name: campaign_sends; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.campaign_sends DISABLE TRIGGER ALL;

COPY public.campaign_sends (id, campaign_id, contact_id, to_email, from_email, subject, ses_message_id, ses_tenant_name, status, sent_at, delivered_at, first_opened_at, last_opened_at, open_count, first_clicked_at, last_clicked_at, click_count, bounced_at, bounce_type, bounce_subtype, complained_at, complaint_type, error_message, created_at, updated_at, variant_id) FROM stdin;
\.


ALTER TABLE public.campaign_sends ENABLE TRIGGER ALL;

--
-- Data for Name: campaign_clicks; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.campaign_clicks DISABLE TRIGGER ALL;

COPY public.campaign_clicks (id, campaign_send_id, clicked_at, url, ip_address, user_agent) FROM stdin;
\.


ALTER TABLE public.campaign_clicks ENABLE TRIGGER ALL;

--
-- Data for Name: campaign_opens; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.campaign_opens DISABLE TRIGGER ALL;

COPY public.campaign_opens (id, campaign_send_id, opened_at, ip_address, user_agent) FROM stdin;
\.


ALTER TABLE public.campaign_opens ENABLE TRIGGER ALL;

--
-- Data for Name: chatwoot_inboxes; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.chatwoot_inboxes DISABLE TRIGGER ALL;

COPY public.chatwoot_inboxes (id, connection_id, external_inbox_id, name, channel_type, channel_identifier, is_active, auto_assign, default_assignee_id, last_message_at, created_at, updated_at, config, status, scope, branch_id, department_id) FROM stdin;
\.


ALTER TABLE public.chatwoot_inboxes ENABLE TRIGGER ALL;

--
-- Data for Name: companies; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.companies DISABLE TRIGGER ALL;

COPY public.companies (id, tenant_id, name, domain, industry, size, revenue, description, address_line_1, address_line_2, city, state, postal_code, country, phone, website, linkedin_url, owner_id, custom_fields, tags, created_by, created_at, updated_at, deleted_at, twitter_handle, type) FROM stdin;
\.


ALTER TABLE public.companies ENABLE TRIGGER ALL;

--
-- Data for Name: compliance_action_logs; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.compliance_action_logs DISABLE TRIGGER ALL;

COPY public.compliance_action_logs (id, tenant_id, action_type, entity_type, entity_id, details, affected_count, ip_address, user_agent, performed_by, performed_at) FROM stdin;
\.


ALTER TABLE public.compliance_action_logs ENABLE TRIGGER ALL;

--
-- Data for Name: consent_logs; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.consent_logs DISABLE TRIGGER ALL;

COPY public.consent_logs (id, tenant_id, contact_id, action, "consentType", "previousValue", "newValue", source, ip_address, user_agent, notes, created_at, created_by_id) FROM stdin;
\.


ALTER TABLE public.consent_logs ENABLE TRIGGER ALL;

--
-- Data for Name: contact_group_members; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.contact_group_members DISABLE TRIGGER ALL;

COPY public.contact_group_members (id, group_id, contact_id, added_at, added_by) FROM stdin;
\.


ALTER TABLE public.contact_group_members ENABLE TRIGGER ALL;

--
-- Data for Name: contractor_assignments; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.contractor_assignments DISABLE TRIGGER ALL;

COPY public.contractor_assignments (id, tenant_id, contractor_id, deal_id, role, start_at, end_at, status, notes, created_by, created_at, updated_at, is_override, override_reason, slot_index) FROM stdin;
8c2291eb-237a-485e-a1e0-af5816c69af2	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	84d5653c-d416-48d0-84b1-d5bec8edfeec	80b85df3-c0a9-4c72-9710-2508bc7691a6	close_protection	2026-05-21 04:00:00	2026-05-25 18:00:00	assigned	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 10:20:11.488	2026-05-19 22:23:40.088	t	Demo data — engineered double-booking to showcase calendar conflict signal	\N
04d485a8-01ff-4a31-b6d7-367b782f744f	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	84d5653c-d416-48d0-84b1-d5bec8edfeec	c18c00a5-6808-4262-87b3-b6be0d522aad	close_protection	2026-05-22 04:00:00	2026-05-24 18:00:00	confirmed	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 10:20:11.488	2026-05-19 22:23:40.088	t	Demo data — engineered double-booking to showcase calendar conflict signal	\N
3fa52130-a106-4c29-a516-e55b00e5bf5d	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	c66b6830-c263-4b7a-9790-68ee5b63592c	db4ea4f9-0df2-44c5-94d9-aa9c25840920	unarmed_guard	2026-06-28 05:00:00	2026-06-29 15:00:00	assigned	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 10:20:11.488	2026-05-19 10:20:11.488	f	\N	\N
ccaffca0-1aed-4bbd-81e8-409f1bb29768	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	fe58227b-7e1f-4a05-958b-2afcfcc31d07	db4ea4f9-0df2-44c5-94d9-aa9c25840920	unarmed_guard	2026-06-28 05:00:00	2026-06-29 15:00:00	assigned	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 10:20:11.488	2026-05-19 10:20:11.488	f	\N	\N
99da3fcd-7d40-450e-9c18-5bed53bc35a7	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	73bc0b54-fb3d-4ff3-b527-84ae8dce454c	80b85df3-c0a9-4c72-9710-2508bc7691a6	armed_guard	2026-05-21 04:00:00	2026-05-25 18:00:00	assigned	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 10:20:11.488	2026-05-19 10:20:11.488	f	\N	\N
9b66e975-1b3f-46fa-b750-1f63327887f4	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	a5f76051-6509-4267-af9e-5fb535c83be6	80b85df3-c0a9-4c72-9710-2508bc7691a6	driver	2026-05-21 04:00:00	2026-05-25 18:00:00	confirmed	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 10:20:11.488	2026-05-19 10:20:11.488	f	\N	\N
c1d543e9-c536-468a-b7a9-c08be440c8e1	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	2609bf52-f643-4229-b44f-b820335f584c	80b85df3-c0a9-4c72-9710-2508bc7691a6	tactical	2026-05-21 04:00:00	2026-05-25 18:00:00	confirmed	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 10:20:11.488	2026-05-19 10:20:11.488	f	\N	\N
b5c3e0d7-0afa-47bf-a83d-9e0d6a389a74	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	8c193b95-85a9-43ce-9580-0422be560b09	c18c00a5-6808-4262-87b3-b6be0d522aad	close_protection	2026-05-18 04:00:00	2026-05-24 18:00:00	on_site	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 10:20:11.488	2026-05-19 10:20:11.488	f	\N	\N
017bd40a-8ca7-426b-97da-22c5d4189bb0	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	754866e6-8a93-45c0-a1df-325f82a05d89	c18c00a5-6808-4262-87b3-b6be0d522aad	close_protection	2026-05-18 04:00:00	2026-05-24 18:00:00	on_site	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 10:20:11.488	2026-05-19 10:20:11.488	f	\N	\N
5fea6d5e-892f-4ae0-b730-98a0c604ae1b	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	f51e5969-f90f-40d3-b544-0f79aef2bfa0	c18c00a5-6808-4262-87b3-b6be0d522aad	close_protection	2026-05-18 04:00:00	2026-05-24 18:00:00	on_site	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 10:20:11.488	2026-05-19 10:20:11.488	f	\N	\N
8356fa8a-3c47-4379-9d07-b4da6bb23f5d	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	cc79f666-23f3-4904-bcf5-8e3a557cc8dd	c18c00a5-6808-4262-87b3-b6be0d522aad	armed_guard	2026-05-18 04:00:00	2026-05-24 18:00:00	on_site	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 10:20:11.488	2026-05-19 10:20:11.488	f	\N	\N
92bc39a2-2569-4929-ac22-8d77151f467b	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	a2a01ca3-4f38-4927-9638-ac0712c7db3e	c18c00a5-6808-4262-87b3-b6be0d522aad	armed_guard	2026-05-18 16:00:00	2026-05-24 04:00:00	on_site	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 10:20:11.488	2026-05-19 10:20:11.488	f	\N	\N
4c09f983-fe35-4c6b-9d4b-ae25ba2176cf	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	239ba064-8c03-45f2-9f2f-0437c5f756c1	c18c00a5-6808-4262-87b3-b6be0d522aad	escort	2026-05-18 04:00:00	2026-05-24 18:00:00	on_site	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 10:20:11.488	2026-05-19 10:20:11.488	f	\N	\N
dad7e78d-3d19-452a-ab4f-726bd2feeff2	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	73bc0b54-fb3d-4ff3-b527-84ae8dce454c	31623031-0e0c-4eab-8246-0e8ec585e02d	armed_guard	2026-05-27 05:00:00	2026-06-02 16:00:00	assigned	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 10:20:11.488	2026-05-19 10:20:11.488	f	\N	\N
5b5de683-9cc1-4d76-8bc6-6b7fa5940d7e	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	f2de0b01-e171-49a3-afe9-81ef5aac389e	31623031-0e0c-4eab-8246-0e8ec585e02d	armed_guard	2026-05-27 05:00:00	2026-06-02 16:00:00	assigned	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 10:20:11.488	2026-05-19 10:20:11.488	f	\N	\N
4fc59491-e92d-402d-885a-34986b92aa24	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	34caea85-0f0f-41b8-828d-5ce3d0c5382c	31623031-0e0c-4eab-8246-0e8ec585e02d	armed_guard	2026-05-27 05:00:00	2026-06-02 16:00:00	assigned	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 10:20:11.488	2026-05-19 10:20:11.488	f	\N	\N
1860d2e8-cef0-438b-ae86-4cb8fcf56153	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	55c7dcd6-b9f8-479d-9dee-72f448ed5b27	db4ea4f9-0df2-44c5-94d9-aa9c25840920	armed_guard	2026-06-28 05:00:00	2026-06-29 15:00:00	assigned	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 10:20:11.488	2026-05-19 10:20:11.488	f	\N	\N
7b467870-f553-4bee-8624-259b9be91980	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	e0dd4ca1-5212-44bd-99ac-befd1f1afd1d	db4ea4f9-0df2-44c5-94d9-aa9c25840920	armed_guard	2026-06-28 05:00:00	2026-06-29 15:00:00	assigned	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 10:20:11.488	2026-05-19 10:20:11.488	f	\N	\N
\.


ALTER TABLE public.contractor_assignments ENABLE TRIGGER ALL;

--
-- Data for Name: contractor_profiles; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.contractor_profiles DISABLE TRIGGER ALL;

COPY public.contractor_profiles (id, tenant_id, contact_id, psira_grade, psira_number, firearm_competent, first_aid_certified, defensive_driving, documents, notes, active, created_by, created_at, updated_at, deleted_at) FROM stdin;
722a8ff8-34eb-4814-b682-626d26ee0004	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	84d5653c-d416-48d0-84b1-d5bec8edfeec	A	PSI-200000	t	t	t	[]	Lead CPO. Diplomatic protection certified.	t	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N
4ff562e7-7abf-4931-bf20-154d90e3bdc8	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	8c193b95-85a9-43ce-9580-0422be560b09	A	PSI-207919	t	t	t	[]	\N	t	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N
dba17b24-d5f4-4b07-ab2c-e5a49be4027e	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	754866e6-8a93-45c0-a1df-325f82a05d89	A	PSI-215838	t	t	t	[]	Currently on extended assignment in Cape Town.	t	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N
318b6268-2aa5-4c0a-b731-b2149492fd87	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	f51e5969-f90f-40d3-b544-0f79aef2bfa0	A	PSI-223757	t	t	f	[]	\N	t	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N
e7b31800-0664-402f-ab1a-3cf6978bbc3c	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	73bc0b54-fb3d-4ff3-b527-84ae8dce454c	B	PSI-231676	t	t	t	[]	\N	t	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N
a0a71209-cc89-4371-91c2-9591a1863ca9	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	a5f76051-6509-4267-af9e-5fb535c83be6	B	PSI-239595	t	t	t	[]	Prefers night shifts.	t	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N
f3d9b5bd-663d-433c-8c1f-cb6d7b37c613	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	2609bf52-f643-4229-b44f-b820335f584c	B	PSI-247514	t	f	t	[]	\N	t	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N
80c6171e-0629-4d96-bbec-b57820a00401	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	cc79f666-23f3-4904-bcf5-8e3a557cc8dd	B	PSI-255433	t	t	f	[]	\N	t	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N
e2c46049-a3f9-4f3d-b255-1aea6c653ff5	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	48f262d8-33d2-4310-8ae9-663a8aebc9fe	B	PSI-263352	t	f	t	[]	On medical leave through end of June.	f	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N
76474afe-a414-4dc7-94a4-48fc7431f357	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	a2a01ca3-4f38-4927-9638-ac0712c7db3e	B	PSI-271271	t	t	f	[]	\N	t	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N
bb2f8141-6178-416f-872f-0e5dc416d909	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	34caea85-0f0f-41b8-828d-5ce3d0c5382c	C	PSI-279190	t	t	f	[]	\N	t	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N
83add725-04d5-4cbf-9ff7-dfa4f1173966	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	55c7dcd6-b9f8-479d-9dee-72f448ed5b27	C	PSI-287109	t	f	f	[]	\N	t	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N
ac5af3b6-db60-4e94-af7f-08cd0ab6c848	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	e0dd4ca1-5212-44bd-99ac-befd1f1afd1d	C	PSI-295028	t	f	f	[]	\N	t	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N
f3ee1f9e-b1e6-47bf-857a-40245e1d3c68	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	99238fe0-7371-4fa7-9137-289280a81bf2	C	PSI-302947	f	t	f	[]	Firearm renewal pending — armed posts paused.	t	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N
ebb60806-34ad-4f73-9d56-90e16de8ad8c	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	f2de0b01-e171-49a3-afe9-81ef5aac389e	C	PSI-310866	t	t	f	[]	On unpaid leave.	f	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N
790af69a-79eb-42ca-8c77-7ddccc17a676	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	239ba064-8c03-45f2-9f2f-0437c5f756c1	C	PSI-318785	t	f	t	[]	\N	t	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N
38951c7c-1fee-4bcc-beab-b5d0306cd508	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	c66b6830-c263-4b7a-9790-68ee5b63592c	D	PSI-326704	f	t	f	[]	\N	t	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N
ce093af5-7814-4c83-836f-2e4b91b2385b	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	fe58227b-7e1f-4a05-958b-2afcfcc31d07	D	PSI-334623	f	f	t	[]	\N	t	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N
6cd19265-49f7-4462-baa2-929a56ec7bfe	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	8f6a0cca-7166-4f46-8fe9-8a14a50b0914	D	PSI-342542	f	f	f	[]	Off roster pending re-screening.	f	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N
ac03091e-9d08-4a3d-8864-a899712d6fca	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	3e1be741-5bc4-439c-a6dc-f94bac46e229	D	PSI-350461	f	t	f	[]	\N	t	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-18 20:02:20.864	2026-05-18 20:02:20.864	\N
\.


ALTER TABLE public.contractor_profiles ENABLE TRIGGER ALL;

--
-- Data for Name: conversation_automotive_contexts; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.conversation_automotive_contexts DISABLE TRIGGER ALL;

COPY public.conversation_automotive_contexts (id, conversation_id, tenant_id, inquiry_type, confidence, interested_vehicle_id, interested_make, interested_model, budget_min, budget_max, has_trade_in, trade_in_make, trade_in_model, trade_in_year, wants_test_drive, preferred_date, preferred_branch, routed_to_branch_id, routed_to_user_id, routed_at, converted_to_deal_id, converted_to_test_drive_id, converted_to_trade_in_id, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.conversation_automotive_contexts ENABLE TRIGGER ALL;

--
-- Data for Name: inbox_folders; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.inbox_folders DISABLE TRIGGER ALL;

COPY public.inbox_folders (id, tenant_id, name, color, "order", type, filter_criteria, contact_group_id, created_by, created_at, updated_at, deleted_at) FROM stdin;
\.


ALTER TABLE public.inbox_folders ENABLE TRIGGER ALL;

--
-- Data for Name: conversation_folders; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.conversation_folders DISABLE TRIGGER ALL;

COPY public.conversation_folders (id, folder_id, conversation_id, added_at, added_by) FROM stdin;
\.


ALTER TABLE public.conversation_folders ENABLE TRIGGER ALL;

--
-- Data for Name: inbox_tags; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.inbox_tags DISABLE TRIGGER ALL;

COPY public.inbox_tags (id, tenant_id, name, color, "order", created_by, created_at, updated_at, deleted_at) FROM stdin;
\.


ALTER TABLE public.inbox_tags ENABLE TRIGGER ALL;

--
-- Data for Name: conversation_tags; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.conversation_tags DISABLE TRIGGER ALL;

COPY public.conversation_tags (id, tag_id, conversation_id, added_at, added_by) FROM stdin;
\.


ALTER TABLE public.conversation_tags ENABLE TRIGGER ALL;

--
-- Data for Name: crm_custom_field_definitions; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.crm_custom_field_definitions DISABLE TRIGGER ALL;

COPY public.crm_custom_field_definitions (id, tenant_id, entity_type, field_key, name, description, field_type, options, is_required, min_value, max_value, max_length, is_active, "order", created_by, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.crm_custom_field_definitions ENABLE TRIGGER ALL;

--
-- Data for Name: custom_tables; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.custom_tables DISABLE TRIGGER ALL;

COPY public.custom_tables (id, tenant_id, name, slug, description, icon, color, default_view, created_by, created_at, updated_at, deleted_at) FROM stdin;
\.


ALTER TABLE public.custom_tables ENABLE TRIGGER ALL;

--
-- Data for Name: custom_fields; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.custom_fields DISABLE TRIGGER ALL;

COPY public.custom_fields (id, table_id, name, slug, type, config, is_required, is_unique, "order", width, created_at, updated_at, default_value) FROM stdin;
\.


ALTER TABLE public.custom_fields ENABLE TRIGGER ALL;

--
-- Data for Name: custom_records; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.custom_records DISABLE TRIGGER ALL;

COPY public.custom_records (id, table_id, tenant_id, data, created_by, created_at, updated_at, deleted_at) FROM stdin;
\.


ALTER TABLE public.custom_records ENABLE TRIGGER ALL;

--
-- Data for Name: custom_views; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.custom_views DISABLE TRIGGER ALL;

COPY public.custom_views (id, table_id, name, type, config, is_default, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.custom_views ENABLE TRIGGER ALL;

--
-- Data for Name: data_subject_requests; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.data_subject_requests DISABLE TRIGGER ALL;

COPY public.data_subject_requests (id, tenant_id, contact_id, request_type, status, priority, requested_at, request_source, request_method, requester_name, requester_email, requester_phone, identity_verified, identity_verified_at, identity_verified_by, verification_method, assigned_to, due_at, responded_at, completed_at, rejected_at, rejection_reason, deletion_scope, deletion_details, export_format, export_url, export_expires_at, rectification_details, internal_notes, response_notes, created_at, updated_at, created_by) FROM stdin;
\.


ALTER TABLE public.data_subject_requests ENABLE TRIGGER ALL;

--
-- Data for Name: data_subject_request_logs; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.data_subject_request_logs DISABLE TRIGGER ALL;

COPY public.data_subject_request_logs (id, request_id, action, details, metadata, performed_by, performed_at) FROM stdin;
\.


ALTER TABLE public.data_subject_request_logs ENABLE TRIGGER ALL;

--
-- Data for Name: deal_assignees; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.deal_assignees DISABLE TRIGGER ALL;

COPY public.deal_assignees (id, deal_id, user_id, role, is_primary, created_at) FROM stdin;
\.


ALTER TABLE public.deal_assignees ENABLE TRIGGER ALL;

--
-- Data for Name: deal_contacts; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.deal_contacts DISABLE TRIGGER ALL;

COPY public.deal_contacts (id, deal_id, contact_id, role, is_primary, created_at) FROM stdin;
e9668b98-2776-4011-bd8b-478de43459bc	36ed8fe8-9c91-45bf-8a69-3c250f9afae5	2e212679-f1ef-4f12-b878-2b62fdcb66f2	primary	t	2026-05-19 10:20:11.488
178fbc7c-4246-4618-90b8-c7b3886536ee	085f13af-6023-4382-9a35-d1b827a94d26	c1623288-6887-44c0-9243-96c203d341f4	primary	t	2026-05-19 10:20:11.488
be57c4fb-7241-4ac3-b749-6ed2fd3b169d	b5e73fd2-41be-4878-bf7d-133d074e7164	df692a6a-3aeb-47ac-b1d5-8885ff67d566	primary	t	2026-05-19 10:20:11.488
ea7573b3-9aed-4b66-9da7-b789ced64d10	80b85df3-c0a9-4c72-9710-2508bc7691a6	9d562752-58d8-4718-b44a-3f5506aaa99d	primary	t	2026-05-19 10:20:11.488
e6130983-adf0-4654-bfe3-ae3f6efe2760	c18c00a5-6808-4262-87b3-b6be0d522aad	434631cc-917b-403e-9b4a-3e53c872ec1d	primary	t	2026-05-19 10:20:11.488
bcd1918c-3ca6-480b-a06a-6106542bcfa3	f7ed7bf6-6dd6-45b8-a62c-0cf3baf40340	794055df-9c79-4d15-ae70-27ee06060c1a	primary	t	2026-05-19 10:20:11.488
9ee617d4-a3ac-4deb-81b7-969af92ea311	31623031-0e0c-4eab-8246-0e8ec585e02d	62df8b39-536b-4ec7-a5e1-c81c8fa50eb2	primary	t	2026-05-19 10:20:11.488
d83c0ccf-a4d7-461b-9914-2d2ded52af58	db4ea4f9-0df2-44c5-94d9-aa9c25840920	336b1024-d2db-4165-a3ac-26bce90a25ee	primary	t	2026-05-19 10:20:11.488
\.


ALTER TABLE public.deal_contacts ENABLE TRIGGER ALL;

--
-- Data for Name: fi_product_categories; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.fi_product_categories DISABLE TRIGGER ALL;

COPY public.fi_product_categories (id, tenant_id, name, code, description, type, sort_order, icon, color, is_active, created_at, updated_at, deleted_at) FROM stdin;
\.


ALTER TABLE public.fi_product_categories ENABLE TRIGGER ALL;

--
-- Data for Name: fi_providers; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.fi_providers DISABLE TRIGGER ALL;

COPY public.fi_providers (id, tenant_id, name, code, contact_name, contact_email, contact_phone, website, api_endpoint, api_config, chargeback_window_days, is_active, created_by, created_at, updated_at, deleted_at) FROM stdin;
\.


ALTER TABLE public.fi_providers ENABLE TRIGGER ALL;

--
-- Data for Name: fi_products; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.fi_products DISABLE TRIGGER ALL;

COPY public.fi_products (id, tenant_id, category_id, provider_id, name, code, description, type, pricing_type, retail_price, min_price, max_price, cost_price, rate_table, taxable, vat_inclusive, term_months_options, coverage_km_options, max_vehicle_age, max_vehicle_mileage, new_vehicles_only, used_vehicles_only, eligible_makes, excluded_makes, eligibility_rules, commissionable, commission_type, commission_value, commission_rules, gl_revenue_account, gl_cost_account, sort_order, is_active, is_featured, created_by, created_at, updated_at, deleted_at) FROM stdin;
\.


ALTER TABLE public.fi_products ENABLE TRIGGER ALL;

--
-- Data for Name: deal_fi_products; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.deal_fi_products DISABLE TRIGGER ALL;

COPY public.deal_fi_products (id, tenant_id, deal_id, fi_product_id, branch_id, product_name, product_code, product_type, category_name, provider_name, sell_price, cost_price, gross_profit, vat_amount, term_months, coverage_km, contract_number, policy_number, contract_start_date, contract_end_date, status, quoted_at, sold_at, funded_at, activated_at, cancelled_at, cancel_reason, cancelled_by, refund_amount, refund_date, chargeback_at, chargeback_amount, chargeback_reason, claim_count, total_claim_amount, last_claim_date, sold_by_user_id, commission_amount, commission_status, commission_paid_at, commission_clawed_at, commission_clawed_amount, notes, created_by, created_at, updated_at, deleted_at) FROM stdin;
\.


ALTER TABLE public.deal_fi_products ENABLE TRIGGER ALL;

--
-- Data for Name: deal_fi_product_claims; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.deal_fi_product_claims DISABLE TRIGGER ALL;

COPY public.deal_fi_product_claims (id, tenant_id, deal_fi_product_id, claim_number, claim_date, description, amount, status, resolved_at, resolved_by, resolution_notes, paid_amount, paid_at, created_by, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.deal_fi_product_claims ENABLE TRIGGER ALL;

--
-- Data for Name: deal_staffing_requirements; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.deal_staffing_requirements DISABLE TRIGGER ALL;

COPY public.deal_staffing_requirements (id, tenant_id, deal_id, role, required_count, notes, slot_details, created_by, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.deal_staffing_requirements ENABLE TRIGGER ALL;

--
-- Data for Name: deal_stage_history; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.deal_stage_history DISABLE TRIGGER ALL;

COPY public.deal_stage_history (id, deal_id, from_stage_id, to_stage_id, moved_by, moved_at, duration) FROM stdin;
8855481e-5384-4cf1-9850-282e19ca1dbd	36ed8fe8-9c91-45bf-8a69-3c250f9afae5	d27e2196-6e45-4dce-9e92-402227df06d4	b80a3d55-dcbc-4b53-962d-df62b5490e96	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 14:14:31.277	14059
280d8ec8-ffb7-41d4-9ddc-4aaec89c30a5	b5e73fd2-41be-4878-bf7d-133d074e7164	aa98f055-4d90-4f81-9fb6-ae8073976c48	3c409720-3f06-4b48-81e3-bdce4d6ca996	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 16:43:03.427	22971
8600c166-8e87-4589-b004-5f26b81d720f	b5e73fd2-41be-4878-bf7d-133d074e7164	3c409720-3f06-4b48-81e3-bdce4d6ca996	8a069c47-4772-468c-9d9b-dd7857043998	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 16:43:06.805	3
2b96f80b-5286-42ab-a851-2278c6527634	36ed8fe8-9c91-45bf-8a69-3c250f9afae5	b80a3d55-dcbc-4b53-962d-df62b5490e96	aa98f055-4d90-4f81-9fb6-ae8073976c48	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-20 07:09:45.274	60914
\.


ALTER TABLE public.deal_stage_history ENABLE TRIGGER ALL;

--
-- Data for Name: trade_ins; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.trade_ins DISABLE TRIGGER ALL;

COPY public.trade_ins (id, tenant_id, branch_id, vin, make, model, variant, year, body_type, engine_size, fuel_type, transmission, drivetrain, mileage, mileage_unit, exterior_color, interior_color, registration_no, exterior_condition, interior_condition, mechanical_condition, overall_condition, has_service_history, has_damage, damage_description, market_value, offered_value, accepted_value, currency, status, appraised_at, appraised_by, customer_notes, appraisal_notes, internal_notes, has_outstanding_finance, outstanding_finance_amount, lien_holder_name, lien_holder_phone, lien_holder_account_no, lien_holder_email, settlement_amount, settlement_date, settlement_method, settlement_reference, settlement_notes, clearance_status, clearance_requested_at, clearance_received_at, clearance_document_url, converted_vehicle_id, converted_at, converted_by, created_by, created_at, updated_at, deleted_at) FROM stdin;
\.


ALTER TABLE public.trade_ins ENABLE TRIGGER ALL;

--
-- Data for Name: deal_trade_ins; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.deal_trade_ins DISABLE TRIGGER ALL;

COPY public.deal_trade_ins (id, deal_id, trade_in_id, is_primary, created_at) FROM stdin;
\.


ALTER TABLE public.deal_trade_ins ENABLE TRIGGER ALL;

--
-- Data for Name: direct_conversations; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.direct_conversations DISABLE TRIGGER ALL;

COPY public.direct_conversations (id, tenant_id, type, name, created_by, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.direct_conversations ENABLE TRIGGER ALL;

--
-- Data for Name: direct_conversation_participants; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.direct_conversation_participants DISABLE TRIGGER ALL;

COPY public.direct_conversation_participants (id, conversation_id, user_id, joined_at, last_read_at, left_at) FROM stdin;
\.


ALTER TABLE public.direct_conversation_participants ENABLE TRIGGER ALL;

--
-- Data for Name: direct_messages; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.direct_messages DISABLE TRIGGER ALL;

COPY public.direct_messages (id, conversation_id, sender_id, content, attachments, read_by, created_at, updated_at, edited_at, deleted_at) FROM stdin;
\.


ALTER TABLE public.direct_messages ENABLE TRIGGER ALL;

--
-- Data for Name: dynamic_groups; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.dynamic_groups DISABLE TRIGGER ALL;

COPY public.dynamic_groups (id, tenant_id, name, description, filter_rules, created_by, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.dynamic_groups ENABLE TRIGGER ALL;

--
-- Data for Name: dynamic_group_members; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.dynamic_group_members DISABLE TRIGGER ALL;

COPY public.dynamic_group_members (id, group_id, user_id, added_at, last_read_at) FROM stdin;
\.


ALTER TABLE public.dynamic_group_members ENABLE TRIGGER ALL;

--
-- Data for Name: dynamic_group_messages; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.dynamic_group_messages DISABLE TRIGGER ALL;

COPY public.dynamic_group_messages (id, group_id, sender_id, content, attachments, created_at, updated_at, edited_at, deleted_at) FROM stdin;
\.


ALTER TABLE public.dynamic_group_messages ENABLE TRIGGER ALL;

--
-- Data for Name: email_logs; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.email_logs DISABLE TRIGGER ALL;

COPY public.email_logs (id, tenant_id, connection_id, direction, message_id, thread_id, from_address, to_addresses, cc_addresses, bcc_addresses, subject, status, error_message, error_code, provider, attempts, last_attempt_at, sent_at, delivered_at, opened_at, clicked_at, bounced_at, conversation_id, contact_id, request_meta, response_meta, created_at) FROM stdin;
\.


ALTER TABLE public.email_logs ENABLE TRIGGER ALL;

--
-- Data for Name: email_suppressions; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.email_suppressions DISABLE TRIGGER ALL;

COPY public.email_suppressions (id, tenant_id, email, reason, bounce_type, bounce_subtype, source, source_id, metadata, suppressed_at, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.email_suppressions ENABLE TRIGGER ALL;

--
-- Data for Name: export_jobs; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.export_jobs DISABLE TRIGGER ALL;

COPY public.export_jobs (id, tenant_id, user_id, status, format, entities, filters, total_records, processed_records, file_url, file_size, error, created_at, started_at, completed_at, expires_at) FROM stdin;
\.


ALTER TABLE public.export_jobs ENABLE TRIGGER ALL;

--
-- Data for Name: fi_claims; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.fi_claims DISABLE TRIGGER ALL;

COPY public.fi_claims (id, tenant_id, branch_id, deal_fi_product_id, contact_id, claim_number, claim_type, claim_date, description, estimated_amount, approved_amount, status, currency, customer_first_name, customer_last_name, customer_email, customer_phone, claim_token, submitted_via_public, resolved_at, resolved_by, resolution_notes, paid_amount, paid_at, paid_by, created_by, created_at, updated_at, deleted_at) FROM stdin;
\.


ALTER TABLE public.fi_claims ENABLE TRIGGER ALL;

--
-- Data for Name: fi_claim_documents; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.fi_claim_documents DISABLE TRIGGER ALL;

COPY public.fi_claim_documents (id, tenant_id, claim_id, category, filename, storage_key, mime_type, size, thumbnail_key, width, height, description, sort_order, uploaded_by, uploaded_at, deleted_at) FROM stdin;
\.


ALTER TABLE public.fi_claim_documents ENABLE TRIGGER ALL;

--
-- Data for Name: fi_product_branch_overrides; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.fi_product_branch_overrides DISABLE TRIGGER ALL;

COPY public.fi_product_branch_overrides (id, tenant_id, branch_id, fi_product_id, "isActive", retail_price, min_price, max_price, cost_price, commission_value, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.fi_product_branch_overrides ENABLE TRIGGER ALL;

--
-- Data for Name: finance_applications; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.finance_applications DISABLE TRIGGER ALL;

COPY public.finance_applications (id, deal_id, tenant_id, finance_type, provider, application_ref, status, submitted_at, responded_at, vehicle_price, deposit_amount, deposit_percent, loan_term_months, interest_rate, balloon_percent, balloon_amount, monthly_payment, total_repayment, gfv_mileage_limit, rto_includes_insurance, rto_includes_tracker, rto_buyout_amount, notes, decline_reason, created_by, created_at, updated_at, deleted_at) FROM stdin;
\.


ALTER TABLE public.finance_applications ENABLE TRIGGER ALL;

--
-- Data for Name: finance_application_documents; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.finance_application_documents DISABLE TRIGGER ALL;

COPY public.finance_application_documents (id, finance_application_id, tenant_id, document_type, filename, url, mime_type, size, uploaded_by, verified_at, verified_by, notes, created_at) FROM stdin;
\.


ALTER TABLE public.finance_application_documents ENABLE TRIGGER ALL;

--
-- Data for Name: finance_approvals; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.finance_approvals DISABLE TRIGGER ALL;

COPY public.finance_approvals (id, finance_application_id, tenant_id, requested_by, requested_at, threshold, reason, status, approved_by, approved_at, rejected_by, rejected_at, notes) FROM stdin;
\.


ALTER TABLE public.finance_approvals ENABLE TRIGGER ALL;

--
-- Data for Name: finance_house_configs; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.finance_house_configs DISABLE TRIGGER ALL;

COPY public.finance_house_configs (id, tenant_id, provider, is_enabled, api_endpoint, api_key, api_secret, webhook_secret, default_terms, max_loan_amount, min_deposit, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.finance_house_configs ENABLE TRIGGER ALL;

--
-- Data for Name: finance_rate_tables; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.finance_rate_tables DISABLE TRIGGER ALL;

COPY public.finance_rate_tables (id, tenant_id, provider, vehicle_type, term_months, min_rate, max_rate, balloon_max, effective_from, effective_to, created_at) FROM stdin;
\.


ALTER TABLE public.finance_rate_tables ENABLE TRIGGER ALL;

--
-- Data for Name: generated_assets; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.generated_assets DISABLE TRIGGER ALL;

COPY public.generated_assets (id, generation_id, type, variant, file_url, content, metadata, rating, feedback, saved_to_library, created_at) FROM stdin;
\.


ALTER TABLE public.generated_assets ENABLE TRIGGER ALL;

--
-- Data for Name: invoice_line_items; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.invoice_line_items DISABLE TRIGGER ALL;

COPY public.invoice_line_items (id, invoice_id, product_id, description, quantity, unit_price, discount, tax_rate, total, sort_order, item_type, original_quantity, primary_unit, variable_values, calculation_breakdown, part_id, source_branch_id, fulfillment_status, labor_hours, labor_rate) FROM stdin;
\.


ALTER TABLE public.invoice_line_items ENABLE TRIGGER ALL;

--
-- Data for Name: invoice_recipients; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.invoice_recipients DISABLE TRIGGER ALL;

COPY public.invoice_recipients (id, invoice_id, email, type, token, token_expires_at, viewed_at, view_count, last_viewed_at, created_at) FROM stdin;
\.


ALTER TABLE public.invoice_recipients ENABLE TRIGGER ALL;

--
-- Data for Name: login_history; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.login_history DISABLE TRIGGER ALL;

COPY public.login_history (id, user_id, success, method, device_type, browser, os, ip_address, location, fail_reason, created_at) FROM stdin;
326b0138-0da9-4aae-ba39-710e64dc90c4	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-18 12:31:13.087
2a233381-194c-4e40-887f-9c9973d15a0e	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-18 17:36:32.913
8abcbcb2-e194-4ec9-8953-edc14526946f	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-18 17:52:07.145
221ef258-b571-456a-aac2-31f01d343a6f	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-18 18:03:07.626
882c06bc-bf3b-4135-afeb-408bdd2256ec	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-18 18:04:57.215
92c39fdc-85bf-404f-8b24-aac879941e41	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-18 18:18:00.733
b9c77d83-1f54-40e6-bee1-573ed1c6079d	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Firefox	macOS	127.0.0.1	\N	\N	2026-05-18 18:18:48.007
acb384c9-f69b-4415-8a2b-c4a5dd9979e8	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-18 18:29:32.483
f1a183a8-2c4c-45e2-af7e-2969717090be	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-18 18:52:53.095
b22b8286-1c57-4592-bf31-ef15c3c2aa39	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-18 19:18:35.023
c721e083-eb77-426c-aa2a-d2ebaeddad3f	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-18 19:51:59.697
41cb0e0e-cff6-4913-aba6-19ed88dc7a56	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-18 19:58:46.066
b91d381c-0892-48c1-8501-4108fa0fb80f	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-18 20:28:32.172
3e6ed594-41de-4b08-be51-690715deab6b	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-19 07:39:04.735
3b97007a-1386-44b5-ba49-e40dcf839709	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-19 08:02:40.931
6e183449-96c0-4c18-a578-2265cd1ec9d6	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-19 08:25:33.001
19ff4a94-5c12-46e7-ab76-6e8521b6af7c	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-19 08:41:19.534
de940634-08af-4b13-9c60-f65842ae3a5e	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-19 08:41:41.686
5fb29262-0c96-4138-b678-e74e25436f55	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-19 08:58:04.522
fbaaa522-aa40-47d1-971d-e23383572ec2	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-19 08:59:09.445
5427ef05-6fd6-428c-a4fc-fb8033637ba1	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-19 09:00:22.553
fe88fad0-7fcb-485e-850b-ffb22b94d833	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-19 09:01:29.076
a687bc69-a0db-464b-bf0f-c0ece7b39776	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-19 09:03:25.321
bd185868-3ae6-4224-8c63-01e619b25d16	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-19 09:37:15.761
6d22fe2f-4f5f-4c97-af17-843f5effe42f	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-19 09:50:17.224
b5849799-8259-408a-9d55-c01743e5682a	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-19 09:52:44.491
f445dc5f-4246-47ee-a877-919d278f447c	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-19 10:13:49.783
d3929edd-ad61-4869-bf37-d5fbdcc6fd8d	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Firefox	macOS	127.0.0.1	\N	\N	2026-05-19 10:19:38.86
2647c908-cec5-4b65-a9d3-e22cb5f64434	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-19 12:19:25.585
22c73bfb-be6c-4171-8604-bb5b20876011	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-19 14:13:07.794
3d48c138-eee7-4601-9ab3-de57a0cb59ee	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Firefox	macOS	127.0.0.1	\N	\N	2026-05-19 14:29:18.504
f2718ea0-ccd1-4fe8-911a-a68537e0074a	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-19 15:47:31.559
84b9243d-60a8-4885-afef-0c71629ed26d	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-19 16:29:28.532
ef7b9142-f230-433c-85a6-d6cc07fd398c	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-19 16:56:50.404
fb1b61c1-ff71-4701-ad69-c288fa80133a	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-19 17:30:58.878
1ede81c1-81aa-40e4-a1a7-f2da6e60d4dd	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-19 18:49:53.524
2180c4c4-8746-4e8d-9eda-a7954a7c4451	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-19 20:25:00.442
d5801cc5-f810-4f5a-a85b-7be18bb263ce	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-19 21:18:59.401
081d0a7c-fc07-4a80-88d5-1263ea93c46e	35ce2d92-214f-4302-8fda-6b136bb35bd4	t	password	Desktop	Unknown	Unknown	127.0.0.1	\N	\N	2026-05-19 21:39:59.701
\.


ALTER TABLE public.login_history ENABLE TRIGGER ALL;

--
-- Data for Name: market_listings; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.market_listings DISABLE TRIGGER ALL;

COPY public.market_listings (id, tenant_id, source, external_id, source_url, make, model, variant, year, price, mileage, transmission, fuel_type, body_type, color, condition, seller_type, seller_name, location, listing_date, image_url, description, scraped_at, expires_at, is_active) FROM stdin;
\.


ALTER TABLE public.market_listings ENABLE TRIGGER ALL;

--
-- Data for Name: marketing_hub_agent_runs; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.marketing_hub_agent_runs DISABLE TRIGGER ALL;

COPY public.marketing_hub_agent_runs (id, run_id, tenant_id, branch_id, user_id, agent_id, agent_name, status, insights_generated, items_analyzed, duration, error, metadata, created_at, completed_at) FROM stdin;
\.


ALTER TABLE public.marketing_hub_agent_runs ENABLE TRIGGER ALL;

--
-- Data for Name: marketing_hub_ai_usage_logs; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.marketing_hub_ai_usage_logs DISABLE TRIGGER ALL;

COPY public.marketing_hub_ai_usage_logs (id, tenant_id, branch_id, component, operation, model, input_tokens, output_tokens, estimated_cost, latency_ms, success, error_message, metadata, "timestamp") FROM stdin;
\.


ALTER TABLE public.marketing_hub_ai_usage_logs ENABLE TRIGGER ALL;

--
-- Data for Name: marketing_hub_audit_logs; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.marketing_hub_audit_logs DISABLE TRIGGER ALL;

COPY public.marketing_hub_audit_logs (id, tenant_id, branch_id, user_id, entity_type, entity_id, action, details, ip_address, user_agent, trace_id, "timestamp") FROM stdin;
\.


ALTER TABLE public.marketing_hub_audit_logs ENABLE TRIGGER ALL;

--
-- Data for Name: marketing_hub_insights; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.marketing_hub_insights DISABLE TRIGGER ALL;

COPY public.marketing_hub_insights (id, tenant_id, branch_id, type, priority, status, target_type, target_id, title, description, reasoning, confidence, suggested_action, source_agent_id, source_run_id, data_points, created_at, reviewed_at, reviewed_by, actioned_at, expires_at, deleted_at) FROM stdin;
\.


ALTER TABLE public.marketing_hub_insights ENABLE TRIGGER ALL;

--
-- Data for Name: marketing_hub_promotional_offers; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.marketing_hub_promotional_offers DISABLE TRIGGER ALL;

COPY public.marketing_hub_promotional_offers (id, tenant_id, branch_id, name, type, status, target_audience, target_vehicles, target_contacts, discount_type, discount_value, discount_percent, min_purchase, max_discount, valid_from, valid_until, terms_conditions, redemption_limit, redemption_count, source_insight_id, source_type, requires_approval, approved_at, approved_by, created_at, created_by, updated_at, deleted_at) FROM stdin;
\.


ALTER TABLE public.marketing_hub_promotional_offers ENABLE TRIGGER ALL;

--
-- Data for Name: marketing_hub_creatives; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.marketing_hub_creatives DISABLE TRIGGER ALL;

COPY public.marketing_hub_creatives (id, tenant_id, branch_id, promotional_offer_id, name, channel, format, status, content, variants, winning_variant_id, ai_model, ai_prompt_used, generation_params, brand_compliance_score, brand_compliance_issues, compliance_checked_at, requires_approval, approved_at, approved_by, rejection_reason, total_sends, total_opens, total_clicks, total_conversions, created_at, created_by, updated_at, deleted_at) FROM stdin;
\.


ALTER TABLE public.marketing_hub_creatives ENABLE TRIGGER ALL;

--
-- Data for Name: marketing_hub_campaigns; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.marketing_hub_campaigns DISABLE TRIGGER ALL;

COPY public.marketing_hub_campaigns (id, tenant_id, branch_id, name, description, type, status, promotional_offer_id, creative_id, target_audience, estimated_reach, scheduled_at, started_at, completed_at, settings, budget_limit, budget_spent, total_recipients, total_sent, total_delivered, total_bounced, total_opened, total_clicked, total_converted, total_unsubscribed, created_at, created_by, updated_at, deleted_at) FROM stdin;
\.


ALTER TABLE public.marketing_hub_campaigns ENABLE TRIGGER ALL;

--
-- Data for Name: marketing_hub_campaign_recipients; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.marketing_hub_campaign_recipients DISABLE TRIGGER ALL;

COPY public.marketing_hub_campaign_recipients (id, campaign_id, contact_id, variant_id, status, sent_at, delivered_at, bounced_at, bounce_reason, opened_at, open_count, clicked_at, click_count, clicks, converted_at, conversion_value, unsubscribed_at, unsubscribe_reason, metadata, created_at) FROM stdin;
\.


ALTER TABLE public.marketing_hub_campaign_recipients ENABLE TRIGGER ALL;

--
-- Data for Name: marketing_hub_configs; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.marketing_hub_configs DISABLE TRIGGER ALL;

COPY public.marketing_hub_configs (id, tenant_id, branch_id, config, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.marketing_hub_configs ENABLE TRIGGER ALL;

--
-- Data for Name: marketing_hub_consents; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.marketing_hub_consents DISABLE TRIGGER ALL;

COPY public.marketing_hub_consents (id, tenant_id, contact_id, consent_type, granted, granted_at, revoked_at, source, source_details, ip_address, user_agent, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.marketing_hub_consents ENABLE TRIGGER ALL;

--
-- Data for Name: marketing_hub_email_logs; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.marketing_hub_email_logs DISABLE TRIGGER ALL;

COPY public.marketing_hub_email_logs (id, tenant_id, branch_id, campaign_id, recipient_id, message_id, recipients, subject, status, sent_at, delivered_at, bounced_at, bounce_type, bounce_sub_type, complained_at, opened_at, open_count, clicked_at, click_count, metadata, created_at) FROM stdin;
\.


ALTER TABLE public.marketing_hub_email_logs ENABLE TRIGGER ALL;

--
-- Data for Name: marketing_hub_feedback_events; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.marketing_hub_feedback_events DISABLE TRIGGER ALL;

COPY public.marketing_hub_feedback_events (id, tenant_id, branch_id, type, entity_type, entity_id, outcome, metrics, context, recorded_at) FROM stdin;
\.


ALTER TABLE public.marketing_hub_feedback_events ENABLE TRIGGER ALL;

--
-- Data for Name: marketing_hub_inquiries; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.marketing_hub_inquiries DISABLE TRIGGER ALL;

COPY public.marketing_hub_inquiries (id, tenant_id, branch_id, source, source_id, channel, contact_id, contact_email, contact_phone, contact_name, vehicle_id, vehicle_interest, subject, message, raw_data, intent, intent_confidence, sentiment, urgency, classification_model, classification_reasoning, status, auto_responded, auto_response_id, assigned_to, assigned_at, resolved_at, resolved_by, resolution_notes, resolution_outcome, deal_id, converted_at, campaign_id, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.marketing_hub_inquiries ENABLE TRIGGER ALL;

--
-- Data for Name: marketing_hub_report_schedules; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.marketing_hub_report_schedules DISABLE TRIGGER ALL;

COPY public.marketing_hub_report_schedules (id, tenant_id, branch_id, template_id, template_name, frequency, day_of_week, day_of_month, hour, timezone, recipients, is_active, last_run_at, next_run_at, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.marketing_hub_report_schedules ENABLE TRIGGER ALL;

--
-- Data for Name: marketing_hub_reports; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.marketing_hub_reports DISABLE TRIGGER ALL;

COPY public.marketing_hub_reports (id, tenant_id, branch_id, template_id, template_name, date_range, data, generated_at, generation_time_ms) FROM stdin;
\.


ALTER TABLE public.marketing_hub_reports ENABLE TRIGGER ALL;

--
-- Data for Name: marketing_workflows; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.marketing_workflows DISABLE TRIGGER ALL;

COPY public.marketing_workflows (id, tenant_id, branch_id, name, description, status, "workflowType", version, nodes, edges, trigger_type, trigger_config, cron_expression, timezone, next_run_at, source_insight_id, source_promotion_id, audience_type, audience_config, estimated_reach, primary_entity, entity_id, context_variables, primary_goal, target_value, run_count, last_run_at, last_run_status, created_by, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.marketing_workflows ENABLE TRIGGER ALL;

--
-- Data for Name: marketing_workflow_executions; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.marketing_workflow_executions DISABLE TRIGGER ALL;

COPY public.marketing_workflow_executions (id, workflow_id, tenant_id, status, execution_path, current_node_id, node_results, started_at, completed_at, duration_ms, recipient_count, success_count, failure_count, final_output, error, trigger_data, triggered_by, created_at) FROM stdin;
\.


ALTER TABLE public.marketing_workflow_executions ENABLE TRIGGER ALL;

--
-- Data for Name: messages; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.messages DISABLE TRIGGER ALL;

COPY public.messages (id, conversation_id, direction, channel, content, sent_by, created_at, attachments, email_headers, email_message_id, external_message_id, is_private, deleted_at, deleted_by) FROM stdin;
835c9a47-49be-4982-a186-507558075262	dd2891a9-5940-4a20-8204-fdcb854c5aa2	inbound	email	Hi Joseph, this is Sarah at Acme Events Co. (sarah@acmeevents.co.za, 011-555-0123). We need 6 armed guards for our annual gala at the Sandton Convention Centre on 12 June 2026, from 6pm to 2am. Please send through a quote at your earliest convenience.	\N	2026-05-19 10:20:12.255	\N	\N	\N	\N	f	\N	\N
7a5cd2c0-6dfa-42a6-9a8a-5b8ade594521	10c1b550-49ff-4c4c-9dec-0c3b57a1747c	inbound	email	Good afternoon. We're hosting a corporate function at Discovery HQ this weekend (29-31 May) and need two close protection officers for overnight cover Friday through Sunday morning. Grade A operators preferred. Please send a quote. — Reza Patel, Head of Security, Discovery Health (reza.patel@discoveryhealth.co.za)	\N	2026-05-19 10:20:12.255	\N	\N	\N	\N	f	\N	\N
aec69717-10a2-488c-ab3d-fcc8631ef10a	9de375ac-e888-4d9d-ba51-901b3f1787e2	inbound	email	We require 4 unarmed guards on ongoing 12-hour shifts starting 20 May, perimeter cover at our Pretoria mission. Initial 30-day quote requested. Contact: M. van Heerden, mvanheerden@embassy.gov.	\N	2026-05-19 10:20:12.255	\N	\N	\N	\N	f	\N	\N
cce3c1b2-4bbe-4bab-99b0-9f3409dd7209	8711be8e-47b6-45f6-a2cf-502c711fc26c	inbound	email	Confirming our VIP stay cover request for 8-10 June: 3 close protection officers, 24-hour rotating shifts, Presidential Suite floor. — Hilton Sandton Security	\N	2026-05-19 10:20:12.255	\N	\N	\N	\N	f	\N	\N
\.


ALTER TABLE public.messages ENABLE TRIGGER ALL;

--
-- Data for Name: notifications; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.notifications DISABLE TRIGGER ALL;

COPY public.notifications (id, tenant_id, user_id, type, title, message, link, is_read, read_at, metadata, created_at) FROM stdin;
9d62e679-5a68-43a1-a0f2-5d1257bf389c	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	35ce2d92-214f-4302-8fda-6b136bb35bd4	deal_won	New Deal Created	Deal "bn" has been created in stage "Inquiry".	/deals/c83592bb-c971-4e1b-bef2-32937b99fcbb	f	\N	{"stage": "Inquiry", "value": "0", "dealId": "c83592bb-c971-4e1b-bef2-32937b99fcbb", "currency": "ZAR", "dealName": "bn"}	2026-05-19 10:56:37.411
6dde60af-627e-4dfe-af8d-f83e6c654398	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	35ce2d92-214f-4302-8fda-6b136bb35bd4	deal_stage_changed	Deal Stage Changed	"TechCorp Annual Conference Security" moved from "Inquiry" to "Quoted"	/deals/36ed8fe8-9c91-45bf-8a69-3c250f9afae5	f	\N	{"dealId": "36ed8fe8-9c91-45bf-8a69-3c250f9afae5", "toStage": "Quoted", "fromStage": "Inquiry"}	2026-05-19 14:14:31.333
2f1fe7f4-b06c-4ce9-92ef-9626ee2e6977	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	35ce2d92-214f-4302-8fda-6b136bb35bd4	deal_stage_changed	Deal Stage Changed	"bn" moved from "Inquiry" to "Quoted"	/deals/c83592bb-c971-4e1b-bef2-32937b99fcbb	f	\N	{"dealId": "c83592bb-c971-4e1b-bef2-32937b99fcbb", "toStage": "Quoted", "fromStage": "Inquiry"}	2026-05-19 16:37:22.039
df466758-0db7-4e65-a96f-a8267764e18c	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	35ce2d92-214f-4302-8fda-6b136bb35bd4	deal_lost	Deal Lost	"bn" has been marked as lost	/deals/c83592bb-c971-4e1b-bef2-32937b99fcbb	f	\N	{"value": 0, "dealId": "c83592bb-c971-4e1b-bef2-32937b99fcbb"}	2026-05-19 16:37:22.274
b860b49d-2437-4270-86a8-f9f5a650785a	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	35ce2d92-214f-4302-8fda-6b136bb35bd4	deal_stage_changed	Deal Stage Changed	"Sarah — 6 × armed guard — Sandton Convention Centre" moved from "Inquiry" to "Quoted"	/deals/51476e44-db04-4a87-9a9b-2cc793c30077	f	\N	{"dealId": "51476e44-db04-4a87-9a9b-2cc793c30077", "toStage": "Quoted", "fromStage": "Inquiry"}	2026-05-19 16:42:27.748
28959291-f20c-4fee-aa3f-33838bab4e01	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	35ce2d92-214f-4302-8fda-6b136bb35bd4	deal_stage_changed	Deal Stage Changed	"Sarah — 6 × armed guard — Sandton Convention Centre" moved from "Inquiry" to "Quoted"	/deals/15af9c81-f22a-483d-9af5-2ff6d2963f92	f	\N	{"dealId": "15af9c81-f22a-483d-9af5-2ff6d2963f92", "toStage": "Quoted", "fromStage": "Inquiry"}	2026-05-19 16:42:30.888
dfb9ec58-8953-42bb-827a-c66193ea4e82	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	35ce2d92-214f-4302-8fda-6b136bb35bd4	deal_stage_changed	Deal Stage Changed	"Sarah — 6 × armed guard — Sandton Convention Centre" moved from "Quoted" to "Confirmed"	/deals/15af9c81-f22a-483d-9af5-2ff6d2963f92	f	\N	{"dealId": "15af9c81-f22a-483d-9af5-2ff6d2963f92", "toStage": "Confirmed", "fromStage": "Quoted"}	2026-05-19 16:42:38.087
b2368ae1-08ae-4a90-9c7d-5a75b94428fd	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	35ce2d92-214f-4302-8fda-6b136bb35bd4	deal_stage_changed	Deal Stage Changed	"Hilton Sandton VIP Stay" moved from "Confirmed" to "Staffed"	/deals/b5e73fd2-41be-4878-bf7d-133d074e7164	f	\N	{"dealId": "b5e73fd2-41be-4878-bf7d-133d074e7164", "toStage": "Staffed", "fromStage": "Confirmed"}	2026-05-19 16:43:03.501
f0d67988-eb33-470c-897e-cffdb225db22	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	35ce2d92-214f-4302-8fda-6b136bb35bd4	deal_stage_changed	Deal Stage Changed	"Hilton Sandton VIP Stay" moved from "Staffed" to "In Progress"	/deals/b5e73fd2-41be-4878-bf7d-133d074e7164	f	\N	{"dealId": "b5e73fd2-41be-4878-bf7d-133d074e7164", "toStage": "In Progress", "fromStage": "Staffed"}	2026-05-19 16:43:06.895
9b1d2ad6-0b74-42be-a4f3-0ed9dcb8bf3c	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	35ce2d92-214f-4302-8fda-6b136bb35bd4	deal_stage_changed	Deal Stage Changed	"Sarah — 6 × armed guard — Sandton Convention Centre" moved from "Quoted" to "Confirmed"	/deals/51476e44-db04-4a87-9a9b-2cc793c30077	f	\N	{"dealId": "51476e44-db04-4a87-9a9b-2cc793c30077", "toStage": "Confirmed", "fromStage": "Quoted"}	2026-05-19 16:43:10.513
dc584afa-0bcc-4f3a-a3e8-225692d03375	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	35ce2d92-214f-4302-8fda-6b136bb35bd4	deal_stage_changed	Deal Stage Changed	"Sarah — 6 × armed guard — Sandton Convention Centre" moved from "Confirmed" to "Staffed"	/deals/51476e44-db04-4a87-9a9b-2cc793c30077	f	\N	{"dealId": "51476e44-db04-4a87-9a9b-2cc793c30077", "toStage": "Staffed", "fromStage": "Confirmed"}	2026-05-19 16:43:12.782
a3422053-66e5-48d1-bde1-bda19c941202	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	35ce2d92-214f-4302-8fda-6b136bb35bd4	deal_stage_changed	Deal Stage Changed	"Sarah — 6 × armed guard — Sandton Convention Centre" moved from "Confirmed" to "Staffed"	/deals/15af9c81-f22a-483d-9af5-2ff6d2963f92	f	\N	{"dealId": "15af9c81-f22a-483d-9af5-2ff6d2963f92", "toStage": "Staffed", "fromStage": "Confirmed"}	2026-05-19 16:59:58.687
e1769a13-f72e-4569-8e2c-d591c13b690d	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	35ce2d92-214f-4302-8fda-6b136bb35bd4	deal_stage_changed	Deal Stage Changed	"Sarah — 6 × armed guard — Sandton Convention Centre" moved from "Quoted" to "Confirmed"	/deals/7bd0766a-fd32-499d-a0f8-3efd0a487021	f	\N	{"dealId": "7bd0766a-fd32-499d-a0f8-3efd0a487021", "toStage": "Confirmed", "fromStage": "Quoted"}	2026-05-20 07:09:43.112
04b16c35-9d87-49f0-914d-3a5f1f51aa1d	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	35ce2d92-214f-4302-8fda-6b136bb35bd4	deal_stage_changed	Deal Stage Changed	"TechCorp Annual Conference Security" moved from "Quoted" to "Confirmed"	/deals/36ed8fe8-9c91-45bf-8a69-3c250f9afae5	f	\N	{"dealId": "36ed8fe8-9c91-45bf-8a69-3c250f9afae5", "toStage": "Confirmed", "fromStage": "Quoted"}	2026-05-20 07:09:45.315
\.


ALTER TABLE public.notifications ENABLE TRIGGER ALL;

--
-- Data for Name: oauth_states; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.oauth_states DISABLE TRIGGER ALL;

COPY public.oauth_states (id, state, tenant_id, user_id, provider, name, is_default, metadata, expires_at, created_at) FROM stdin;
\.


ALTER TABLE public.oauth_states ENABLE TRIGGER ALL;

--
-- Data for Name: part_invoices; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.part_invoices DISABLE TRIGGER ALL;

COPY public.part_invoices (id, tenant_id, branch_id, invoice_number, customer_id, customer_name, subtotal, tax_amount, total, payment_method, paid_at, notes, created_by, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.part_invoices ENABLE TRIGGER ALL;

--
-- Data for Name: suppliers; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.suppliers DISABLE TRIGGER ALL;

COPY public.suppliers (id, tenant_id, name, code, contact_person, phone, email, website, address, city, province, postal_code, country, account_number, payment_terms, credit_limit, tax_number, notes, is_active, created_by, created_at, updated_at, deleted_at) FROM stdin;
\.


ALTER TABLE public.suppliers ENABLE TRIGGER ALL;

--
-- Data for Name: parts; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.parts DISABLE TRIGGER ALL;

COPY public.parts (id, tenant_id, branch_id, brand, compatible_models, part_name, part_number, oem_part_number, barcode, part_type, part_classification, description, year_from, year_to, engine_type, variants, fitment_notes, cost_price, retail_price, trade_price, wholesale_price, core_charge, is_core_part, quantity_on_hand, quantity_reserved, quantity_on_order, min_stock_level, max_stock_level, reorder_quantity, auto_reorder, bin_location, weight, length, width, height, unit_of_measure, primary_supplier_id, supplier_part_number, lead_time_days, min_order_quantity, last_cost_update, supersedes_part_id, superseded_by_part_id, images, status, created_by, created_at, updated_at, deleted_at) FROM stdin;
\.


ALTER TABLE public.parts ENABLE TRIGGER ALL;

--
-- Data for Name: part_invoice_items; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.part_invoice_items DISABLE TRIGGER ALL;

COPY public.part_invoice_items (id, part_invoice_id, part_id, quantity, unit_price, total_price) FROM stdin;
\.


ALTER TABLE public.part_invoice_items ENABLE TRIGGER ALL;

--
-- Data for Name: part_transactions; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.part_transactions DISABLE TRIGGER ALL;

COPY public.part_transactions (id, tenant_id, part_id, branch_id, transaction_type, quantity, unit_cost, total_cost, reference_type, reference_id, balance_after, notes, created_by, created_at) FROM stdin;
\.


ALTER TABLE public.part_transactions ENABLE TRIGGER ALL;

--
-- Data for Name: part_transfers; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.part_transfers DISABLE TRIGGER ALL;

COPY public.part_transfers (id, tenant_id, from_branch_id, to_branch_id, transfer_number, status, reason, requested_at, approved_at, shipped_at, received_at, approved_by, received_by, notes, created_by, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.part_transfers ENABLE TRIGGER ALL;

--
-- Data for Name: part_transfer_items; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.part_transfer_items DISABLE TRIGGER ALL;

COPY public.part_transfer_items (id, part_transfer_id, part_id, quantity_requested, quantity_shipped, quantity_received, notes) FROM stdin;
\.


ALTER TABLE public.part_transfer_items ENABLE TRIGGER ALL;

--
-- Data for Name: payment_transactions; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.payment_transactions DISABLE TRIGGER ALL;

COPY public.payment_transactions (id, tenant_id, invoice_id, booking_id, amount, currency, payment_method, reference, status, paid_at, notes, external_id, provider_id, webhook_payload, recorded_by, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.payment_transactions ENABLE TRIGGER ALL;

--
-- Data for Name: pending_messages; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.pending_messages DISABLE TRIGGER ALL;

COPY public.pending_messages (id, tenant_id, user_id, message_type, target_id, event_name, payload, priority, created_at, expires_at, delivered_at, attempts) FROM stdin;
\.


ALTER TABLE public.pending_messages ENABLE TRIGGER ALL;

--
-- Data for Name: pipeline_field_definitions; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.pipeline_field_definitions DISABLE TRIGGER ALL;

COPY public.pipeline_field_definitions (id, pipeline_id, field_key, name, description, field_type, options, is_required, min_value, max_value, max_length, is_active, "order", created_by, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.pipeline_field_definitions ENABLE TRIGGER ALL;

--
-- Data for Name: product_variables; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.product_variables DISABLE TRIGGER ALL;

COPY public.product_variables (id, product_id, name, label, description, variable_type, impact_type, is_required, default_value, options, validation_rules, impact_value, cost, is_quantity_multiplier, applies_to, conditions, display_order, help_text, placeholder, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.product_variables ENABLE TRIGGER ALL;

--
-- Data for Name: promotion_usages; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.promotion_usages DISABLE TRIGGER ALL;

COPY public.promotion_usages (id, promotion_id, tenant_id, contact_id, quote_id, invoice_id, booking_id, discount_amount, used_at) FROM stdin;
\.


ALTER TABLE public.promotion_usages ENABLE TRIGGER ALL;

--
-- Data for Name: purchase_orders; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.purchase_orders DISABLE TRIGGER ALL;

COPY public.purchase_orders (id, tenant_id, branch_id, supplier_id, po_number, status, total_amount, notes, ordered_at, expected_at, received_at, created_by, created_at, updated_at, deleted_at) FROM stdin;
\.


ALTER TABLE public.purchase_orders ENABLE TRIGGER ALL;

--
-- Data for Name: purchase_order_items; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.purchase_order_items DISABLE TRIGGER ALL;

COPY public.purchase_order_items (id, purchase_order_id, part_id, quantity_ordered, quantity_received, unit_cost, total_cost, notes) FROM stdin;
\.


ALTER TABLE public.purchase_order_items ENABLE TRIGGER ALL;

--
-- Data for Name: quote_comments; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.quote_comments DISABLE TRIGGER ALL;

COPY public.quote_comments (id, quote_id, author_email, author_name, content, is_internal, created_at) FROM stdin;
\.


ALTER TABLE public.quote_comments ENABLE TRIGGER ALL;

--
-- Data for Name: quote_line_items; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.quote_line_items DISABLE TRIGGER ALL;

COPY public.quote_line_items (id, quote_id, product_id, description, quantity, unit_price, discount, tax_rate, total, sort_order, item_type, part_id, source_branch_id, fulfillment_status, labor_hours, labor_rate, original_quantity, primary_unit, variable_values, calculation_breakdown) FROM stdin;
cc44a944-1d5c-4a0c-aed7-04b1c283c2cb	efcaad2b-4fe4-42e0-8a2a-7ce6abd6a715	\N	Close protection officer × 3 — 24h shift @ R650/h	3.00	15600.00	0.00	15.00	53820.00	0	service	\N	\N	\N	\N	\N	\N	\N	\N	\N
e5ccb967-9736-4b73-9015-a37644bcb88e	60642f2a-9f76-4be7-80ff-af15b772235e	\N	Armed guard × 6 — 12h shift @ R250/h	6.00	3000.00	0.00	15.00	20700.00	0	service	\N	\N	\N	\N	\N	\N	\N	null	null
98b335d3-b3bf-4e7b-81b8-7be660ace84c	73b0ef14-1f99-4caa-8473-c38cc1717cb6	\N	Armed guard × 6 — 12h shift @ R250/h	6.00	3000.00	0.00	15.00	20700.00	0	service	\N	\N	\N	\N	\N	\N	\N	null	null
f8981929-ba52-49b3-88a5-1bbfe8829e62	5377d79e-9502-4d80-8e27-294ca99ec565	\N	Armed guard × 6 — 12h shift @ R250/h	6.00	3000.00	0.00	15.00	20700.00	0	service	\N	\N	\N	\N	\N	\N	\N	null	null
4a77e9e8-8bc3-4d9c-a64a-641f234a7014	4107d6e3-e54d-4cd9-80de-182ead6de0fa	\N	Armed guard × 6 — 12h shift @ R250/h	6.00	3000.00	0.00	15.00	20700.00	0	service	\N	\N	\N	\N	\N	\N	\N	null	null
\.


ALTER TABLE public.quote_line_items ENABLE TRIGGER ALL;

--
-- Data for Name: quote_recipients; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.quote_recipients DISABLE TRIGGER ALL;

COPY public.quote_recipients (id, quote_id, email, type, token, token_expires_at, viewed_at, view_count, last_viewed_at, created_at) FROM stdin;
\.


ALTER TABLE public.quote_recipients ENABLE TRIGGER ALL;

--
-- Data for Name: refresh_tokens; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.refresh_tokens DISABLE TRIGGER ALL;

COPY public.refresh_tokens (id, user_id, token, expires_at, created_at, revoked_at) FROM stdin;
77c1e29a-c829-4b55-ba9d-352846964f58	35ce2d92-214f-4302-8fda-6b136bb35bd4	25f46ce4651b59c76660db9b3fdc048fd7aaf8406b15a4fd80e9f3a416240b16767540c4b4483b10cf2868937dc4f6d11fc2b7c1fc002df704273be3081cfea5	2026-05-25 12:31:13.075	2026-05-18 12:31:13.078	\N
da84986f-ba39-474b-911f-059e875fe1e7	35ce2d92-214f-4302-8fda-6b136bb35bd4	84d07179462e7a6310f286e92049b154f8a515f01c12bfde4b73cf365acdae44111fe3abd50f2e134f3e02507f850f19320266cda69c5daf10f630092a42e18d	2026-05-25 17:36:32.83	2026-05-18 17:36:32.843	\N
f8d932aa-9426-4086-a758-3066993f60a9	35ce2d92-214f-4302-8fda-6b136bb35bd4	72484d4c8ea61d7f52c8f57ce8d358c45f40a495adafc54b0038b6cd07d572e3e731f36698fa43f3d66a3ffbb412fdb653be13cd00b0d90517675247e815dd9d	2026-05-25 17:52:07.131	2026-05-18 17:52:07.14	\N
af3c81d5-584a-463b-ae81-324f0507530b	35ce2d92-214f-4302-8fda-6b136bb35bd4	fcc2b4bc8d15ac87844dec9ff7e6c6b2f7ee82ba8eafc310cf6ff9c3151915abf7bd33f64c383dbc7b6e845f27ebd18cffe62b51d8bd2b3c2fbfc87965a72614	2026-05-25 18:03:07.622	2026-05-18 18:03:07.623	\N
7371e2de-3c95-4545-90ee-9021a7a696ca	35ce2d92-214f-4302-8fda-6b136bb35bd4	a977ca2b3ef61cbcec03610f81571d9fa5b1e85997db37c8af8a434b1828c022ecd7754e21c22666123d28f3714b8dfe60d70a890457c3e3af2232f0c436ce3d	2026-05-25 18:04:57.214	2026-05-18 18:04:57.214	\N
af00f1af-5196-43b8-9cad-ee43c83b8890	35ce2d92-214f-4302-8fda-6b136bb35bd4	37a19e999e662e66e3be9a32e23afc682fe9ed3df0b79fc307c266212bb315a42d824b04502e5d514ba50edb4c736184bc76c09900c6f04330a916a55f7d7f67	2026-05-25 18:18:00.724	2026-05-18 18:18:00.725	\N
1372ee49-1615-445d-b4af-8d7373ba13a4	35ce2d92-214f-4302-8fda-6b136bb35bd4	6e16dcb8e0e1d661abb1c910aa1c6810e8de7e9c7d350a933bc963d3d3b89dfe3ddd04e887d497f2fae85c732d0890768f7d547bcda509b04a66c814f7ae789b	2026-05-25 18:18:48.002	2026-05-18 18:18:48.003	2026-05-18 18:28:49.264
a846903a-1880-460b-8009-62081ca2506c	35ce2d92-214f-4302-8fda-6b136bb35bd4	924d705a300ef1901040557f147556bbf139043f9f903c594905eb9c96ae44bec77c0396d8adfab355a3c00ccafb5baa15eb24b7060ddc0b99621d32c6e8326c	2026-05-25 18:29:32.479	2026-05-18 18:29:32.479	\N
fb6b5917-da0b-4b23-aa2f-441c047e93b9	35ce2d92-214f-4302-8fda-6b136bb35bd4	85b6d1f2ee8486586fd9f5594d4ef49d72b46d432e74c20a0e9301dbd97ae711d2652f8394d2c959574a1f11a8737bce59ae056c04406c32ae23cd5c62146d8e	2026-05-25 18:28:49.273	2026-05-18 18:28:49.285	2026-05-18 18:38:51.376
99c4868c-4410-4df3-948d-58e5f8f7da05	35ce2d92-214f-4302-8fda-6b136bb35bd4	03d01575aaaadd27d34e944a8863b08c6c0da552a85f99c894e1162491263d96832bd35567138a4c2ba5001cbbd44ef3418a7b274f7e9eeb907d61677b8e1c07	2026-05-25 18:38:51.381	2026-05-18 18:38:51.382	2026-05-18 18:48:55.525
54b8a155-817b-4cb5-bc6d-75759a86514a	35ce2d92-214f-4302-8fda-6b136bb35bd4	9141b243b789aa66603a9d91ce1d4a1ab390e365d23ec61b15e8a152a4528fd6847f3b5ff7f91652b6208087a0a948df31cac161f0d72f85c9e74c13e1976269	2026-05-25 18:52:53.083	2026-05-18 18:52:53.085	\N
132678a8-2dbb-496c-ac92-d37cee0880f7	35ce2d92-214f-4302-8fda-6b136bb35bd4	8381b3b87eab3130e29a92bef6ff0ee64e19e1e05d32f4de05804df56a130a4bf14c6eeb18793e778cfbe319d8310f90f00d3a62c948c42e858e057c620818ae	2026-05-25 18:48:55.538	2026-05-18 18:48:55.54	2026-05-18 18:58:57.969
eafe0e9e-4c0f-419d-979d-415cb611ccfc	35ce2d92-214f-4302-8fda-6b136bb35bd4	b5b249386751671048b39db15b1512678657f551949631f2a37a3881e4250bc3c268c8fcedf98a808b15470ebf8741a104f13b3913f78485005202f2021be935	2026-05-25 18:58:57.982	2026-05-18 18:58:57.983	2026-05-18 19:08:59.981
7e4fe9df-8fb9-46a7-90d4-155d2d9f9bca	35ce2d92-214f-4302-8fda-6b136bb35bd4	022b17d4d2d9cf9c5bbaf903153e7d403ac7a4d776bc10633ae570380070ed8aad9a66520424854237fdb63c6498b23e59d69d0acd38e4b409a92016925ead72	2026-05-25 19:18:35.009	2026-05-18 19:18:35.012	\N
2590b4a7-ca52-4768-8351-9162e58b2e35	35ce2d92-214f-4302-8fda-6b136bb35bd4	2faa98faf9d17741b956c13cb18482834b86e20d0fd13149442c57d33f133efb74ef6fec1f46b1b471f5cb9b0a8f6b6c58d7e9dc5e37e91cefda0afc98e06d89	2026-05-25 19:08:59.993	2026-05-18 19:08:59.997	2026-05-18 19:18:59.703
b75cc323-f7e6-4ca3-a8ef-ff04bee2aff6	35ce2d92-214f-4302-8fda-6b136bb35bd4	6e0c572dd0a98c78ef56b4065a243f9da1696cc2c2fbd5614d6672ee4e6f4ab268243c59e5d5b52891f2c0a37cfb4afe51d421ffc034fd4620ee61f462f5c038	2026-05-25 19:18:59.706	2026-05-18 19:18:59.707	2026-05-18 19:29:00.587
9d6eea6a-82f2-404c-9fde-5882184ed7ce	35ce2d92-214f-4302-8fda-6b136bb35bd4	79810787715a60a110be47a7f1348a6f0f3143137c2ce5c5f04787ad9ab09eabc62fae8f6c6d466cef0f383b7031be3a0b1f6df494e661ce346db5f55a0237dd	2026-05-25 19:29:00.598	2026-05-18 19:29:00.6	2026-05-18 19:39:00.64
8da162a0-1bb5-4cc5-b334-1244418e1f2b	35ce2d92-214f-4302-8fda-6b136bb35bd4	400c9f1d5b7bbe7654d62be0d6129669b58974970fdb34ec42497ad4c369dc225484de7d9b935e820678d42d6e93f8f37a2ec43d94e9a3d13bc26178f80b9d8d	2026-05-25 19:39:00.667	2026-05-18 19:39:00.667	2026-05-18 19:49:01.4
41e28826-589c-43a7-bb96-ee476dd749f7	35ce2d92-214f-4302-8fda-6b136bb35bd4	c8b4ca346099bb6757d343d9009e4a49f2fac1a27ba3cbc15e878e4c782bcda13b6ff5cebc95620bae2c9fe34ac4278af77c5fe84be3440825b20bd8ee491c4d	2026-05-25 19:51:59.691	2026-05-18 19:51:59.692	\N
790f0bb2-b268-470d-a5d5-16867d79c875	35ce2d92-214f-4302-8fda-6b136bb35bd4	9d9d21f117e4264095c0c72450dcf1334599e1b901e29b4c205ed59456ef0c8d3332793df4257f405c6eb7b13ca2a76f953cfca90c70614393ca81873a889b44	2026-05-25 19:58:46.052	2026-05-18 19:58:46.054	\N
a7920852-727b-48ab-a349-886290c43e31	35ce2d92-214f-4302-8fda-6b136bb35bd4	dc5adf18425a64f71bc16bbfba72316e6c26718f6ad4f31d2707765bef5315fd35dfea9d0f23fb81a62a6fdcaeb57db13d5e9916297a39dcf97b45aca3ee8284	2026-05-25 19:49:01.412	2026-05-18 19:49:01.414	2026-05-18 19:59:02.298
51673437-742e-420c-8c60-35951116cf1f	35ce2d92-214f-4302-8fda-6b136bb35bd4	45c0dac24a4a14e1db79d47cfd2715ba7b82d74533c6d9b1514da600b6a95a9cec223baaa550636722cc23a3777087e90cb1600e89dc75a1597dbeca598ef325	2026-05-25 19:59:02.301	2026-05-18 19:59:02.302	2026-05-18 20:09:02.43
9bd878c4-6b10-4e1b-96d2-57febbd5ba0b	35ce2d92-214f-4302-8fda-6b136bb35bd4	8b5aa1fd4597c06be41f99f503bbd244579423e798aad7f648c66662017d6f4239c3781441bb89c74f14ecbda35a4dd4d53e2b5e5099734f8a9f3e0d48f1eb46	2026-05-25 20:09:02.443	2026-05-18 20:09:02.445	2026-05-18 20:19:02.521
ea0a3d80-63fd-4855-bbb9-f4f41ce840ad	35ce2d92-214f-4302-8fda-6b136bb35bd4	3e77ded665a679a73343a8e7f309dd7c1615670ef41dcac803221593fa220d1276596525e3821ac91ef5bf2aba56e22cc57f29091ffba16d4dd4ba9f387a3322	2026-05-25 20:28:32.125	2026-05-18 20:28:32.136	\N
3ebaa3ca-0cf3-4299-bc45-67ccec6fdde0	35ce2d92-214f-4302-8fda-6b136bb35bd4	661c185a08b16d897cd8e7df10c9d8a80fad132c76b78ec796499478174c77fb94d55ecfabaf21f3347770468e58317d2bf5e47d8a41bd2ef6a4d20a303fd76b	2026-05-25 20:19:02.537	2026-05-18 20:19:02.538	2026-05-18 20:29:03.245
eafc4cae-77ee-46ff-8453-ce26f8c8b891	35ce2d92-214f-4302-8fda-6b136bb35bd4	d7cb73916fca9a5e56756c6803f64543fa3f6f66aefc6b61a71f02c7d3623c2aabbe25a52d333a9a7c9251d326aa574bcd1ea9c476e90ea582b99e6cfb3331ac	2026-05-25 20:29:03.249	2026-05-18 20:29:03.251	2026-05-18 20:39:03.355
3770240c-5440-405b-9b84-34e3ccb3257b	35ce2d92-214f-4302-8fda-6b136bb35bd4	40026bf6afe32b559b97215ed5d43877d66dcd09faafc0ed03d7b93bd6c5898b41c240b17c085f4aee9e3fe010f5ff7a5bc1cb3147521d2df03a03dd96e80322	2026-05-25 20:39:03.367	2026-05-18 20:39:03.368	2026-05-18 20:49:03.449
6d5ead2a-5b91-4952-a062-53f3a8e553e0	35ce2d92-214f-4302-8fda-6b136bb35bd4	d38f2ee329958b17bd175b4debbb1229fbeb89024b6886922f289b1312de931d60bb94da78b0a3344ccd94b33a3ff69c2654a2893735a0ff9ab44a5bacf56436	2026-05-25 20:49:03.461	2026-05-18 20:49:03.462	2026-05-18 20:59:03.397
6abaa537-7c86-4228-baf0-5bd65b3989bf	35ce2d92-214f-4302-8fda-6b136bb35bd4	f34a0092077b3e07304a51780a5296daea514f6111b9f59f189656329edf7fcff1b7e89a58049907aa3aabdcbd639f7b17036b9d5f3f8100c2128025f1797a71	2026-05-25 20:59:03.408	2026-05-18 20:59:03.409	2026-05-18 21:09:03.464
2da3daf3-f0d6-435f-9f35-047cabe11945	35ce2d92-214f-4302-8fda-6b136bb35bd4	be736717f20b272685b386c9e35d982c5672c7a37565d23acd640e1a019668fc469eedf9ebd3f799e7d0108e0a7c3d117e3ed5393e95d9192b578f689684de41	2026-05-25 21:09:03.479	2026-05-18 21:09:03.48	2026-05-18 21:19:03.446
86e8c9fa-58b0-465c-8a34-ddc18b2c1980	35ce2d92-214f-4302-8fda-6b136bb35bd4	4aafbaf961ef2218e76dafa75668642958c302d1d5226aef643ddbff0811a40326d52e1521e75f6d4965f73d4e14d3e9d5be0d3a43596ab8bd1e5fc71bc300b9	2026-05-25 21:19:03.46	2026-05-18 21:19:03.461	2026-05-18 21:29:03.542
80d06a5d-ac7c-4352-abfa-09f8276325d4	35ce2d92-214f-4302-8fda-6b136bb35bd4	30745a12739763066f63a7d94fa73cea29bdd8d72ffc64184beb2f8e3358f8ba9c92baa263ec89faf278a3968708ffdfb230f4dda06a7c5f69c1a6335c643a82	2026-05-25 21:29:03.554	2026-05-18 21:29:03.555	2026-05-18 21:39:03.56
7c480e56-2fe8-4228-9945-9a1c5202779c	35ce2d92-214f-4302-8fda-6b136bb35bd4	d3ed1c2d466311643df49c95a9b06ae9145fa42ff8ebd2ce5c3dcae0d2ef30276a8cc1671ebd30105dff43ff5c1429c0376c451cf78de1a9f6856a90dba45bee	2026-05-25 21:39:03.589	2026-05-18 21:39:03.59	2026-05-18 21:49:03.645
8a1ba640-0f4c-4b53-b82b-b0a5219ba0f6	35ce2d92-214f-4302-8fda-6b136bb35bd4	9b30711c6dda082126bcfc73cf54fade15961f2da75e6c0a0b9973931c1697fdb83848505db8cc7df3fd580f67b53360fb352a5bdc6ba21f7ec651614c9f1a39	2026-05-25 21:49:03.65	2026-05-18 21:49:03.653	2026-05-18 21:59:03.745
6a8cc11e-6896-43ab-8455-24f9cd32b45e	35ce2d92-214f-4302-8fda-6b136bb35bd4	d3d97c877177c9c7619afafca3ce0c7d366bfca15502ad6bd717b828e135135ec2f480282d0ed88fa825538b6b33fd3dba9ee49fcae06ace149332c6530e1a94	2026-05-25 21:59:03.749	2026-05-18 21:59:03.75	2026-05-18 22:09:03.819
4da296ea-0ddd-4465-91bb-be5bc9311aec	35ce2d92-214f-4302-8fda-6b136bb35bd4	77b10e90c4e04bac9cee7bce1dd252ebc2dd3ae686ed549cf1cce9cd20d7a4df40fba2297c658733ca3c1dc7fd3cf4624fa52e1ba0fc5c7550c892b9907c74e8	2026-05-25 22:09:03.83	2026-05-18 22:09:03.831	2026-05-18 22:19:03.765
89479297-496e-43bf-95c3-ccec6d646516	35ce2d92-214f-4302-8fda-6b136bb35bd4	523050ac42fc47b703452da7ee2d99318886324fa2855602570a5f1db27d8f18825af67382e1902fdb00c6f3d0d5cfb73d636f0458082c37d6bce4c11eeec976	2026-05-25 22:19:03.769	2026-05-18 22:19:03.77	2026-05-18 22:29:03.847
f03f8b81-6d88-4bab-83bf-c57a2e7633ee	35ce2d92-214f-4302-8fda-6b136bb35bd4	da83c65a6730a2ee0010d58600c085b8895ccddde4fa28256fbe248c2995a9a481cc92db813fa3f1a5cbe39a31502bc3a2aad20e1dc8675c700e2a1715ccc746	2026-05-25 22:29:03.866	2026-05-18 22:29:03.867	2026-05-18 22:39:03.894
5881b965-d6fd-4d2c-b1cb-2799c1f3e11a	35ce2d92-214f-4302-8fda-6b136bb35bd4	ab2176621171db848033f010023ae09c185d258dee1461b30cde9bf2c4b2b6c6c0d6338524dc5e5d4ad07894f1ffb1e511b24d5fffa8a16151710cb0737f4025	2026-05-25 22:39:03.899	2026-05-18 22:39:03.899	2026-05-18 22:49:03.812
f6f78b25-3287-4061-a642-dc52fe6409fc	35ce2d92-214f-4302-8fda-6b136bb35bd4	4f087b295ff948d0e2a947c2173dbe6987677f0a0c245f9d1d0f78ca99b3bf6c783dccefa9d49a45eb0c225627a247b23749e23d5fa24d83b4694e151f1d4654	2026-05-25 22:49:03.82	2026-05-18 22:49:03.821	2026-05-18 22:59:03.824
3f744b80-2ecd-4edf-9a83-44e0c244f772	35ce2d92-214f-4302-8fda-6b136bb35bd4	809b3c574877a263d8a242752c58e5c42c55d33399831c2303138aa25d61fb61094c002718ec5d3becfa2637d55fa483e90fcaa3684776357b1ad53608b38269	2026-05-25 22:59:03.827	2026-05-18 22:59:03.828	2026-05-18 23:09:03.87
bfdfe456-8ebc-4c89-baa9-b35d70cbb06d	35ce2d92-214f-4302-8fda-6b136bb35bd4	cf4a6af21b635bd9f6f6bd996bcf09a8dc59e7b53904bda7dfdcdf556817108c3d38c8e2f7995881ae133ca33ce6677ae58c3a834d87bfcfca0003cdac904e29	2026-05-25 23:09:03.874	2026-05-18 23:09:03.875	2026-05-18 23:19:03.949
c9d2c35e-6d1a-48dd-9526-61a6ece91eac	35ce2d92-214f-4302-8fda-6b136bb35bd4	54a77d356f5cc03064d209d39f56c9405a0daf74cb8d8a9821403f40a80fd0379d9072204af05b36d95d82097cd659fef7d34a62b1b61b4a2e7054b3f7657b10	2026-05-25 23:19:03.953	2026-05-18 23:19:03.954	2026-05-18 23:29:04.053
eefef697-ceab-47a9-9902-0b3e8140aa24	35ce2d92-214f-4302-8fda-6b136bb35bd4	9649d49e1507d7f2054c857b2f8ceae04121146c1f4a2fa27eea9609676a02a1088fe00ca73e2df26c32640fb3342a174637bfbbb1139f0045005861a2edf37f	2026-05-25 23:29:04.057	2026-05-18 23:29:04.058	2026-05-18 23:39:04.105
c41c6172-9b79-4fdf-9f36-ac57a15f60bc	35ce2d92-214f-4302-8fda-6b136bb35bd4	827d16f4d88e812199639fdeb83020a383d17272dff4a47076e63cabec8f990f8846a9d66cb570e54374bdab9fb1394e2b32fb4d5af7715128007caee019d070	2026-05-25 23:39:04.108	2026-05-18 23:39:04.109	2026-05-18 23:49:04.214
aa4408ef-6066-49d7-9e2c-91dc967b813c	35ce2d92-214f-4302-8fda-6b136bb35bd4	a60aad920c5183e12455cbeca4fc73e876a291b591cba0029d48eebad5244c8f554928c831bd63f72ccf38c7bbcb647fb9908b7ba80e14398512e6bf38c31254	2026-05-25 23:49:04.22	2026-05-18 23:49:04.221	2026-05-18 23:59:04.279
152d3ed5-26db-4ad6-a3d2-b04604c2efd0	35ce2d92-214f-4302-8fda-6b136bb35bd4	600a6278b386ec35f9f93a499c48b56b717230707c9bd60135ca28a21e5e5900c22a95ca57b16b14736f3d05d7f53481e55f8b7cacfa9f991bece33a9812214c	2026-05-25 23:59:04.293	2026-05-18 23:59:04.293	2026-05-19 00:09:04.35
6732ac63-82a7-4a58-b72c-28ab731eb591	35ce2d92-214f-4302-8fda-6b136bb35bd4	f983946c0cf58b591984d28c051dcfcf2eef32f99eb7f4a89d3053308ff3a1202c285a3a151da4fbfba56f5fc45511506d0f3e2ad488a8e9782654edb08b2f75	2026-05-26 00:09:04.362	2026-05-19 00:09:04.363	2026-05-19 00:19:04.34
a6abb743-d276-4356-95b1-ef5eb03ec410	35ce2d92-214f-4302-8fda-6b136bb35bd4	f6a35e59a0aefd69445a727db78ff8ae92a8098928a6d0af7b77d83b86966f7edf1ab396a92d553d8a5b42f0f977105802b03b07614c947fec125193a21da118	2026-05-26 00:19:04.352	2026-05-19 00:19:04.354	2026-05-19 00:29:04.357
9c7565b3-1ab7-4f59-bdf0-4e3458784e12	35ce2d92-214f-4302-8fda-6b136bb35bd4	ec962cf29052aad2837dd7fee90f6a7256a0f375b779c220f866eb4c5981d191ed477c9f335fa47ab77b2216468ecdb659df109305e104be8cf7a26c363e1b73	2026-05-26 00:29:04.362	2026-05-19 00:29:04.363	2026-05-19 00:39:04.453
9d57a4d2-be06-4879-b0ba-168ca7848e41	35ce2d92-214f-4302-8fda-6b136bb35bd4	590a6812fb3771d8a007c32cdb2b1681016d9a14ca74e8388f7cfa4ff0d04140141116f1a4db253ba8e7e43d503ec20b6f2daa2680287b6449d72522e6d7eba4	2026-05-26 00:39:04.457	2026-05-19 00:39:04.458	2026-05-19 00:49:04.479
8fc4e2f6-bec0-4e01-b38f-6f7a29e85fba	35ce2d92-214f-4302-8fda-6b136bb35bd4	6440deb5f2f97eab682e6c8db7032c9b79f486c48664f6d6f77c9cbe86b63a95c3570a54e675511602adaca2c0b3f1771a4a10b80c66fdd68fb4c49cd2a497df	2026-05-26 00:49:04.491	2026-05-19 00:49:04.492	2026-05-19 00:59:04.519
37bf0bdb-79f3-4539-a492-488e9a459e44	35ce2d92-214f-4302-8fda-6b136bb35bd4	54f86753b1a6f5f7590b39102e2b55358755794c12c49ad0d827c018bf83d706afa56e10be823225fe3d115ac4eb90d5e02aa7b8a3f2afb562e7cbf76282a310	2026-05-26 00:59:04.537	2026-05-19 00:59:04.537	2026-05-19 01:09:04.6
20f1fb3b-607a-4632-95f3-7bf669e97b98	35ce2d92-214f-4302-8fda-6b136bb35bd4	f6f3ced55a2e27fa553a509941d1cf5c7ad76194d4bdc11e459ef414ef39805bb5cf0ff6541eb331d12b6836f6d8003da80bf8d8e471722a24f445a12a607ff4	2026-05-26 01:09:04.604	2026-05-19 01:09:04.605	2026-05-19 01:19:04.617
ebca3dcc-5804-4134-bf3c-7319afa55911	35ce2d92-214f-4302-8fda-6b136bb35bd4	3114f58dda85a4486cf24a1e0189c08bf5d06a702e2d021dcfc16c5ab7e576746294db9a05b1a1c6935d7f556fd32324a85bb47922e58237a4e388abfa18c06c	2026-05-26 01:19:04.632	2026-05-19 01:19:04.633	2026-05-19 01:29:04.891
da62ca8f-6ef2-476c-8bf6-39ea43fb1f77	35ce2d92-214f-4302-8fda-6b136bb35bd4	de76df42eb67a13bd304247a67c8371efa722447d7ef429ea55b4d3cfda0fe7ee36659b737040aea7e8997cbfea4c3de1be2bcf62bab9ceebb982dcd090cc9b3	2026-05-26 01:29:04.894	2026-05-19 01:29:04.896	2026-05-19 01:39:04.822
4452350e-de43-4998-ace4-e80bde8878fb	35ce2d92-214f-4302-8fda-6b136bb35bd4	f142e9021067bfc059aa4fd35db7056f661b4584c4c311c78945230bcf9f00cc2543c0636730976457bfef64ecc9541360b127c9cb3c8ae309847017d6ff759c	2026-05-26 01:39:04.826	2026-05-19 01:39:04.827	2026-05-19 01:49:04.859
2ac4230a-0213-4a2d-aa9e-c050e015bad6	35ce2d92-214f-4302-8fda-6b136bb35bd4	9ec69d150b7399667baf356eabb62831a7eefa457d199465764cb19c6af22ce89ce3984bde660b16f40b6ca892846e554c6637343020690158e0b2ee6d574008	2026-05-26 01:49:04.871	2026-05-19 01:49:04.872	2026-05-19 01:59:04.902
7ea7705b-3fea-40a0-b5fc-01346fab0b34	35ce2d92-214f-4302-8fda-6b136bb35bd4	27c8717665f1c8426812fc5e0e49be5356166d91c9f3a6deb50372f8b7429a05e5528e3bbc4726fd3728ce25d452d210357edb236518c87e2d3617813f712913	2026-05-26 01:59:04.913	2026-05-19 01:59:04.915	2026-05-19 02:09:04.98
9f5c6d82-0db2-4661-b918-8237d7f40130	35ce2d92-214f-4302-8fda-6b136bb35bd4	c11ac9a6507dc8286874ce4e0121cc1428dbc94864ac779e4a67d0b5b590f202024dd1b50f6ee58c172bea61454248cf4658d132343f03d2a437ded9eb71cc61	2026-05-26 02:09:04.992	2026-05-19 02:09:04.993	2026-05-19 02:19:05.163
37b814c5-5704-4725-a6fd-c950bd660000	35ce2d92-214f-4302-8fda-6b136bb35bd4	9934615c3893d3151f1bf2cfd47b0de4a9d67a32149c690971a28974804f2a0795d6384d2ed2ab22a01c69db5917b701363b572c3dca6c139c0e23827f68901b	2026-05-26 02:19:05.186	2026-05-19 02:19:05.187	2026-05-19 02:29:05.118
70ec450e-4d1a-4125-9500-e2d595926381	35ce2d92-214f-4302-8fda-6b136bb35bd4	c9d80ecaaa893895d402d47646361326625497f37c977ac14454e0a1308116067ca981dca8060cf7360d0a0660499deb7a8e66d11d78f40a28f267c326bc4d08	2026-05-26 02:29:05.139	2026-05-19 02:29:05.141	2026-05-19 02:39:05.181
0611ca41-8da3-41a2-9e80-5640b4342a9d	35ce2d92-214f-4302-8fda-6b136bb35bd4	36dee6a20dba00619ad1786f05205a1950b77e469266285ab3ff0625e21a4578e7c4e905248d196009aa78ee852eed9dcbc73180a4b46811376b5131cd878f36	2026-05-26 02:39:05.195	2026-05-19 02:39:05.196	2026-05-19 02:49:05.241
a5dd995a-8288-4873-abdc-ece236203163	35ce2d92-214f-4302-8fda-6b136bb35bd4	5458d7c6ee23946667862fb0c9359d905318929225bd123284523cf88f73660bf48505f2244940e6938bed2fbe82bd257e8599f996e0619f6c34fcba0863da1a	2026-05-26 02:49:05.28	2026-05-19 02:49:05.281	2026-05-19 02:59:05.265
8774beae-6c5a-4afb-a16c-32701f9b6a9d	35ce2d92-214f-4302-8fda-6b136bb35bd4	e8bd216cbdd5c2238def9e8e4ba54760c5b086ea8a978fad909a6e48d961611f673323964cd8feb62b4134c2cdb6f56e65a15522697ef9592a006b183f776366	2026-05-26 02:59:05.27	2026-05-19 02:59:05.271	2026-05-19 03:09:05.28
d9a1acc6-5e4f-4426-b88e-3647e2b67854	35ce2d92-214f-4302-8fda-6b136bb35bd4	53a607ba1b0bff053de634553bc2ae88cdcc86712f482241bf396350273010f56ad804d3f7f6d006294b8d6b5a6f83834364b51e36eff06e4fce838b7a465fd2	2026-05-26 03:09:05.293	2026-05-19 03:09:05.294	2026-05-19 03:19:05.39
755194ac-b61e-4fde-8486-c92f6e84dfc1	35ce2d92-214f-4302-8fda-6b136bb35bd4	ade73290b2d672cc99f02875687486ec0b83d95a70273311bbfb917bf54654841f4a438772a593e5dd9c75f0a6d4bfb597ea591592b0ac85b57c03600a0cbe9e	2026-05-26 03:19:05.405	2026-05-19 03:19:05.406	2026-05-19 03:29:05.433
64528eff-a199-42d8-9770-e2b5113379d6	35ce2d92-214f-4302-8fda-6b136bb35bd4	fa9582492ae6554721e2d052069daaf20014efe5a1b233bc02c735b7612ed4972d5f66618deb371aa48f230fb67bbd4b3de32787e0afb7651bceaffed744a6e5	2026-05-26 03:29:05.446	2026-05-19 03:29:05.447	2026-05-19 03:39:05.479
6370a10e-21c7-42b4-aef2-2125289553b6	35ce2d92-214f-4302-8fda-6b136bb35bd4	d3da0e8c920efbbb1e1fdbe48865ab11c02e8803e57da78f14b50b260a313c3a218ca9a9c83c96b1f07f66097347f4c979e8f81f740a7122d89daf09f206f8d9	2026-05-26 03:39:05.515	2026-05-19 03:39:05.516	2026-05-19 03:49:05.526
6c98b31e-9c82-46ae-8550-0da9d7032b39	35ce2d92-214f-4302-8fda-6b136bb35bd4	84a286b4a4f5f5d7f1d1aec0fb9d709505193dbf9f83615d0d0d03a3add7aea895ec4d3c59be72f6c3ef42f1ae5b219b2276ca7ee8919de1cefa2a116915b21a	2026-05-26 03:49:05.54	2026-05-19 03:49:05.541	2026-05-19 03:59:05.596
c67c2e40-97c8-4875-9e56-973b2f1b2589	35ce2d92-214f-4302-8fda-6b136bb35bd4	f106afdba6341196a57186cf272977204dc5fc5eba82267037d69a9ba530cda283b7d3562e602bcab7c127a4b370ae4a38ff2c3bdd650769078561f94657937a	2026-05-26 03:59:05.609	2026-05-19 03:59:05.61	2026-05-19 04:09:05.67
2b76e503-e5e8-410a-8c82-cab80f423ad1	35ce2d92-214f-4302-8fda-6b136bb35bd4	56d1c4deef0b7185c6b28c4c9812967c637f4357057f2051a133866685b5adf5138466be22a00247cf50853e0f53b0b6f8924f872c06308a2e7e20a67f558111	2026-05-26 04:09:05.689	2026-05-19 04:09:05.69	2026-05-19 04:19:05.709
ed6f7e6e-5dc1-43f7-9e10-f8a5dfe61cd5	35ce2d92-214f-4302-8fda-6b136bb35bd4	daacc73542c169aca0b4cd277b97725a16f4b53350a725d0af99e40e18803d0271b3dc4f265838268e40a0abe52e083eb8b8ebf616089f967214b1571ea23063	2026-05-26 04:19:05.722	2026-05-19 04:19:05.723	2026-05-19 04:29:05.765
c1a23b81-3727-4a8e-a40d-446d4f0590bc	35ce2d92-214f-4302-8fda-6b136bb35bd4	b5382d5ea042ef864d03ca2e437e443e0ff5841bcd870cbb1181dc055b3474caf9ba31acdb3d5e2746b602bea0976018c4ea301728d00371bc406a595410cb64	2026-05-26 04:29:05.777	2026-05-19 04:29:05.778	2026-05-19 04:39:05.807
ddb3e570-03db-4588-8883-0ba272d66bba	35ce2d92-214f-4302-8fda-6b136bb35bd4	2fb12df9c7332624fb0174f7a6acde67f393449a37ccf10cf6dbe0cfd427c4e6c80b0e48bb374c008292b72e78ccaa5c4618768edf61903a389c65c45b5911a9	2026-05-26 04:39:05.82	2026-05-19 04:39:05.821	2026-05-19 04:49:05.876
36b2fbc6-f152-4aba-971a-4dc9c28a299f	35ce2d92-214f-4302-8fda-6b136bb35bd4	202164a11de2dadface738c037e2a106f0b9211f008f18f8436aa7a737cab6ad0c86be6d74bb656cebab56bb0e2ab7ca5ddd50f3907db7ec4115b3ad211250ca	2026-05-26 04:49:05.906	2026-05-19 04:49:05.907	2026-05-19 04:59:06.167
7067ddd4-c990-4788-b450-e87a31233890	35ce2d92-214f-4302-8fda-6b136bb35bd4	a7d723672fbec71f2337e1bada6d58d616a70f1e39426446a1a1fac46f6ab97eda5c6b921c4c3e0efaadbda0098ab4defb68514a770d726bd45d1efbba5046ea	2026-05-26 04:59:06.178	2026-05-19 04:59:06.179	2026-05-19 05:10:06.026
18ce57cd-ff67-4b50-97ae-d0e243eb3355	35ce2d92-214f-4302-8fda-6b136bb35bd4	04e772d23ef4eb6f6e2de035815632b161617b372be1f5ca0bf895a6d027025fd6621f153fc859e8efb6bcb364fa4d9db54ae1452fbdb0166d1237c24a2a0c3a	2026-05-26 05:10:06.052	2026-05-19 05:10:06.053	2026-05-19 05:21:06.079
a9965edc-7a39-4ebd-a764-40783230503d	35ce2d92-214f-4302-8fda-6b136bb35bd4	324cd1bd3c08d2db5a46b28f5058f5a708020598b6f9bc7c7869492be1d22d5d3136b596c4ed431119d751e8f2f0dc46b405da66834780a321d512f321f67e65	2026-05-26 05:21:06.116	2026-05-19 05:21:06.117	2026-05-19 05:32:06.044
06726412-0037-4c08-8bef-77df08bfa86c	35ce2d92-214f-4302-8fda-6b136bb35bd4	6e930402dd94561c138edd3cdcc22fd7a10586bbaffd8017d007c3814e66eb1075ce49a8f8266eea0a5d44ad3fde0d2428f99efaff41392fe95dfdb88310f040	2026-05-26 05:32:06.057	2026-05-19 05:32:06.058	2026-05-19 05:42:06.407
f95c50de-4bc4-4928-a5ab-f6c7c3ec19ac	35ce2d92-214f-4302-8fda-6b136bb35bd4	4978280490a2c2315b8704c0dcba8d54d107697b3dddcf584553251150f825fbd911d6c196406e17f447b70cf008e4a1fcafaba128b9a65ee02a676c4f047687	2026-05-26 05:42:06.425	2026-05-19 05:42:06.426	2026-05-19 05:52:06.178
c206962d-1640-4ce5-a8fd-0a52f041cc70	35ce2d92-214f-4302-8fda-6b136bb35bd4	4ee7c4679f1a227bc1ea58c1cc61100d76240915e9774b258e603a887614e4b68289051513a356bb7ee89dd62a802792f8f366ef34937fab672d933ae1933db2	2026-05-26 05:52:06.201	2026-05-19 05:52:06.202	2026-05-19 06:02:06.151
c8d8dbd7-02b3-40ae-ab28-2f49f1ef5795	35ce2d92-214f-4302-8fda-6b136bb35bd4	6ba3c4c7a14d91d1a77391dccc585bd5a84c110d9cb4988c305726e5373cdea3b9e7d96479e970aaa9393a37aa6cbc1fab3a2a6ef93ac9632400332edc01e26f	2026-05-26 06:02:06.162	2026-05-19 06:02:06.163	2026-05-19 06:12:06.288
558b177e-2909-4d62-a7df-ad925375882a	35ce2d92-214f-4302-8fda-6b136bb35bd4	c93660615679baaeabbdfc4af1a312db676bdf758c7d9f3cba783955c3ee6825a5200b811873acaf2dd75dc4571b8e328eff17c061bfce3250ff3b0a097a353e	2026-05-26 06:12:06.305	2026-05-19 06:12:06.306	2026-05-19 06:22:06.446
b99ffa3c-4fff-436e-bf7c-577e07c73dc7	35ce2d92-214f-4302-8fda-6b136bb35bd4	90b110e60fb085d5c34b11accdb86355561dea39a2bce1ba7f9fa8aae93406b3e3ddd9530b117d3f50ed45d4d5b47a671032f0e637469e4ac5e2d74f26b27ed4	2026-05-26 06:22:06.498	2026-05-19 06:22:06.499	2026-05-19 06:32:06.306
0990c165-6ec8-42e2-81c3-c2e58ee3aa8c	35ce2d92-214f-4302-8fda-6b136bb35bd4	e40fabb957d5b853d863cc0775164d47a9a92a9b628e6127877bab4018694729dade15ceb83f5031fe67ee3b72b5aec2939f9eb8979ac430d7c269d80867b0fe	2026-05-26 06:32:06.319	2026-05-19 06:32:06.319	2026-05-19 06:42:06.402
ecbb82ee-ef95-4ae4-b4a7-fda1c589be66	35ce2d92-214f-4302-8fda-6b136bb35bd4	5d912c6d100f95262e9c0569b87f0285b761a3ab2f4dc7682f65ed55a4c7687d40e2d994eb78b88862820ec1a16cc362b5790a826e9763fb977b77c2fe8b5a15	2026-05-26 06:42:06.415	2026-05-19 06:42:06.416	2026-05-19 06:52:06.431
3db05afd-7b13-4d27-b4cf-9c4d6cba7b06	35ce2d92-214f-4302-8fda-6b136bb35bd4	5bc9a8ba5db7e239c468a285b2714f58ec297411edd4cd5bb2ef270435fba24889252f8ead9194979885680d13d0af41e7c2951bbf3465c647df8d6f6f9c24c3	2026-05-26 06:52:06.443	2026-05-19 06:52:06.443	2026-05-19 07:02:06.523
342c87e7-8e53-479f-922f-76906c5cc947	35ce2d92-214f-4302-8fda-6b136bb35bd4	b5d487d2e757e5cbc4966bd8ab043717f2ba5fbbc0c1bdd61b48f7a3e62429fef925658d0c9da96ff97d3be819dd479c630f0e35c5e7b41798bcec074b54a47d	2026-05-26 07:02:06.543	2026-05-19 07:02:06.545	2026-05-19 07:12:06.572
77a01a87-39a8-4ffe-b5e8-38125d854e67	35ce2d92-214f-4302-8fda-6b136bb35bd4	4b2896a92776b315db6b8e05274a4d270d8218537a9169c270a964f86ae9404ffe5ef66fd3d815ab5facf19289b9d86213003e9ec02548ce08c96a55f80173d0	2026-05-26 07:12:06.591	2026-05-19 07:12:06.592	2026-05-19 07:22:06.596
a8e5771c-842d-4e35-8679-045e966f524a	35ce2d92-214f-4302-8fda-6b136bb35bd4	5c9f77c2d1d184c4143f5000f79355a4ea1cfdeedb734dbc66905d3038fcd304b02ecb2a049e499e79daeaba7c42d893b7b4e56aa640622277e435659c3db8ae	2026-05-26 07:22:06.638	2026-05-19 07:22:06.639	2026-05-19 07:32:06.711
b82d9393-7262-4ec5-b58e-11301f447d2d	35ce2d92-214f-4302-8fda-6b136bb35bd4	edf4dec1a9ae2aa6a60adb80c10aa041af21fc2ccca4874e1440ae7e6521ac25b2ca3bb0ab40e813ef2c9b7d323a7e6cdd853dc3229146d1ead6de876e78e826	2026-05-26 07:39:04.721	2026-05-19 07:39:04.721	\N
f513ae08-0255-46d3-add8-9b4e37ff80fb	35ce2d92-214f-4302-8fda-6b136bb35bd4	cf341eb550746f8c03fb1512c626e357ace5941dc7151c16c91a8933dbf94713feb5681180cb09503f8d337a56732dc19f606256d82a0677511f84b583a9b8ce	2026-05-26 07:32:06.725	2026-05-19 07:32:06.727	2026-05-19 07:42:06.921
a1821363-470b-456c-a4b5-b66b148b938c	35ce2d92-214f-4302-8fda-6b136bb35bd4	c2477e32799fadddf5214c9908ef0d15e6a2c54b73c587424d5e2f00f964709a4fcdb861e1a9be0b9ddd08c0d00c0c3aaacaaeae46ec8b17702991916f4dfb10	2026-05-26 07:42:06.934	2026-05-19 07:42:06.935	2026-05-19 07:52:06.958
82975dd9-c98a-4b3c-963a-ad64bf0b4320	35ce2d92-214f-4302-8fda-6b136bb35bd4	521ac5ab5d759dec7fe3c37b974759c9451b33f5794f89b52bde9801d3f68f41b1a31a940df3dc91145d4d3e379cc2b85553c451450df400ddba45f63f3faa33	2026-05-26 07:52:06.963	2026-05-19 07:52:06.964	2026-05-19 08:02:06.842
2926e6f4-323a-4495-8209-5aaa6f3a0a91	35ce2d92-214f-4302-8fda-6b136bb35bd4	bf664b8ad5cc3284b3c7f002eca2ebc20e82dd4a46054e68bab973d16452bf0b9d51f5b06fa626e0cc35d7920acff6123a37c8d42772ad2d52edf58d46ef6096	2026-05-26 08:02:40.925	2026-05-19 08:02:40.926	\N
4cdd0f77-48f1-4316-aa62-42e6422a2f01	35ce2d92-214f-4302-8fda-6b136bb35bd4	dd4ea2b1c29a40faa0671b14914340091ee7068e2671ecf87f1b0bdf19da17ee694d13f3f2fc48913151fe43aa61395ffffcdabe94362e20e5ebb9e610a50276	2026-05-26 08:02:06.851	2026-05-19 08:02:06.852	2026-05-19 08:12:06.837
1023c4cc-7000-4346-b3d0-a4dcc0b11895	35ce2d92-214f-4302-8fda-6b136bb35bd4	ea0cd73729450f1659494efdc5e5344977ac9b83c78347867f9f64ab331522833f78afa73cffe08b4b32b15bf564cd670a5f8c4e91d74299aae1b855536eb3e0	2026-05-26 08:12:06.842	2026-05-19 08:12:06.842	2026-05-19 08:22:06.87
b04efb24-981f-40c1-811a-a32033ab375d	35ce2d92-214f-4302-8fda-6b136bb35bd4	8cd4defed0f56a21a243c6f3bf6a5d6081ce5edcc0e8f861595e938ced26867a88d3e11e0bb4b97be5b0b4c2f39e9e122837b970a80158fa48e157975d6955a3	2026-05-26 08:25:32.995	2026-05-19 08:25:32.996	\N
cc4112d4-9452-4f8c-9866-3777dc21fb24	35ce2d92-214f-4302-8fda-6b136bb35bd4	78f05cdbf6f4073cfcb26f03332eefa4c55c1bb4509d620d8323126eff144ee36476e10af1802a0f178ee76e4f52b621f3b511d91b36fa6b93b8a4081285ca0e	2026-05-26 08:22:06.881	2026-05-19 08:22:06.882	2026-05-19 08:32:06.92
9ed4c4af-b7ea-4d1d-8ee3-a806a173de8c	35ce2d92-214f-4302-8fda-6b136bb35bd4	960f6f1576761971e61ebcd3c71208b0335b1e4f7c37222f65d1aeb10d47e5ef774025f7cd190422e2dcbf3629a10109d28cba937a442c4026c939c63c0545e1	2026-05-26 08:41:19.528	2026-05-19 08:41:19.529	\N
900c7695-208a-4163-8e3b-333e68749438	35ce2d92-214f-4302-8fda-6b136bb35bd4	dfa6e027a2d407669861053301575f01ed5b7de182d9bc1e9f8deb20e8e52462d4d81f873ca31d57d415ca34691a60656f28c5b798b0df359fc53aaad3fb81d1	2026-05-26 08:41:41.684	2026-05-19 08:41:41.685	\N
085b0a69-2fe4-4009-8e7b-9b626c84bf92	35ce2d92-214f-4302-8fda-6b136bb35bd4	04544362f8ee1bfb0444c258e3ef5974762d0f26e245560be041612aead4f832c746b17a298bb55a467df1bebcb763632e733041f013e392ec6719bac069326d	2026-05-26 08:32:06.931	2026-05-19 08:32:06.932	2026-05-19 08:42:50.062
9263ad96-361a-4a1c-9208-671f7d36c6a0	35ce2d92-214f-4302-8fda-6b136bb35bd4	f161ad2afed11e97f9920126c0625da8ece0006920ae63430d50a17850da7c4b0746f874231e7e1e431eaf76bb906e60e735906b5dbd4f73969202caa9e0c464	2026-05-26 08:42:50.065	2026-05-19 08:42:50.066	2026-05-19 08:53:05.214
fe09d3fe-5a1d-4f20-b49b-c0f481b9ae06	35ce2d92-214f-4302-8fda-6b136bb35bd4	dc6a53d5a84c2cb167d70698769fcf870c36403b3f564aac8128d5e6d90bb839ee5ce95c86cef255f4e95bc81d1784878df7d8052adc952737c9e9838e499ee2	2026-05-26 08:58:04.515	2026-05-19 08:58:04.518	\N
c9662284-44ab-459c-9a9f-9cde728aa165	35ce2d92-214f-4302-8fda-6b136bb35bd4	bbc14774d1b8ff3c08fc755c88b43c9634b1cd7a7ea573296b7f01a5eb04671209faf6df369e5c97b93a3092760cb6484da58f1d61a1baa8b1bad254a345132f	2026-05-26 08:59:09.441	2026-05-19 08:59:09.442	\N
126decb0-fb91-4715-8054-1a2b80b47b4f	35ce2d92-214f-4302-8fda-6b136bb35bd4	c5945dec239fc406f7b7647cb865f54a9e981a12be00ddfd00508642f2d66d26fd6365a82ef95440e2847f5392d68325602a454aa1b4e927ec867b900a31835f	2026-05-26 09:00:22.546	2026-05-19 09:00:22.549	\N
97871000-af7d-4a84-bf16-99be1a9312e8	35ce2d92-214f-4302-8fda-6b136bb35bd4	c02c32f94e9ef287b2d9cfdd1a773baa1b5c01ca6fe2848054051cbeac5d860f44523c386905ecdbce4d8e17cdb64f55032ca0570813d83b037a66d117cf176c	2026-05-26 09:01:29.07	2026-05-19 09:01:29.072	\N
e47841f0-8f0f-4b3e-b61f-6a240cdc48c1	35ce2d92-214f-4302-8fda-6b136bb35bd4	4debd6c7cc20795ec0a70676a2cc8b9083531a0898798415cec14a960ca9c47f2c75e2d3b3a96e5312801a4098bce2cfe6b8e9c8d5b0b5b56829d465c0599042	2026-05-26 08:53:05.226	2026-05-19 08:53:05.227	2026-05-19 09:03:05.197
b5aba8c9-27e4-4391-a445-66280138b954	35ce2d92-214f-4302-8fda-6b136bb35bd4	db35c983d305a0602535ff6e96bd85664f0fad2cd63e1d23144d0bd57d8baf59e5fa9a32057926d8c99c77955b9ebe0b68f8253d3f73d6763abe4ce168f15cff	2026-05-26 09:03:25.311	2026-05-19 09:03:25.312	\N
93c1e10c-e123-46e9-9e37-4cddccf3fbdb	35ce2d92-214f-4302-8fda-6b136bb35bd4	53fdd11dc2f27c6821051fe48c9c9f61ecd439d9cbef24ab2b396aaf1b28b03a8ec9d670fbbf50b16cc5099160c66d80ef19495f3a5306da70cebfc56dc2d84c	2026-05-26 09:03:05.202	2026-05-19 09:03:05.206	2026-05-19 09:13:06.194
430ca678-babd-4efc-8f0e-96442dc7815f	35ce2d92-214f-4302-8fda-6b136bb35bd4	4fc9d31d23bc87f5b11831897007ecafcb74a1442999b1288bf4988cb83454d83b4951112b4f2ec8c97176090683699afbfc54878ab5979f82f2eae2644ca769	2026-05-26 09:13:06.207	2026-05-19 09:13:06.209	2026-05-19 09:23:36.553
594de77d-2eac-4457-98b7-2076c9037a4d	35ce2d92-214f-4302-8fda-6b136bb35bd4	e9f5518899155502e741c2b599adbdb365cc2c5158c768e12f3d87064f3a953d14bf971f15de7942b6f81a0ad3a742be959615a51f52c2b55b46e5c5e51a7cdc	2026-05-26 09:23:36.567	2026-05-19 09:23:36.569	2026-05-19 09:34:07.957
dd4deb7c-e6a6-4b5d-85d2-7a2765a9d64a	35ce2d92-214f-4302-8fda-6b136bb35bd4	3eb0e86590becf4f403c7a512307aeb12797117394f5ba7b8321bc9dbb04b9e24a191d3e201cd2eb653d384f6bb170e4e2934bb1c84f4d86e981fe0ec1584618	2026-05-26 09:37:15.755	2026-05-19 09:37:15.756	\N
69dad95b-1c8c-4217-bdbd-2950ee3a03ee	35ce2d92-214f-4302-8fda-6b136bb35bd4	d5883eb0ce2e7e52d8ea32a31894e971c856df1cb27de15aebca63643f8c29482aaafa0c540a8eb0e26d936c536a7867f449feab4842553856dcee862cdd9d29	2026-05-26 09:34:07.967	2026-05-19 09:34:07.969	2026-05-19 09:44:36.265
b166655d-d999-4dbf-9d6e-b929114b6530	35ce2d92-214f-4302-8fda-6b136bb35bd4	e89fef0cbef1680fca0e296f31519d94209772c8f21833b28e519d0d560074f1c31d6f29244f1d11fd478de8042640a7efd62fbadbd0a9e009ff548f032b42c2	2026-05-26 09:50:17.217	2026-05-19 09:50:17.219	\N
50c480ca-d5d3-46e9-bdfd-976e7c2b7bf4	35ce2d92-214f-4302-8fda-6b136bb35bd4	aba1067ee7b2aa282cd52f0f89ea242d991ef529dbe93677f07964287c39a7d15c00413742fb73e438de248b41b1e5ddb4c504828744d945dc9092e4085a3e8e	2026-05-26 09:44:36.271	2026-05-19 09:44:36.272	2026-05-19 09:54:47.108
efe07f47-786f-4d22-8194-25d5c953fd2b	35ce2d92-214f-4302-8fda-6b136bb35bd4	87c3893a545e41a2785aa91d708097f3e26b7b830da31ee2b50288ee679e83c1149c097827ce7b06d428f762b3f303fb8fa963ddf8a0feedef603c4b896d90ca	2026-05-26 09:52:44.487	2026-05-19 09:52:44.488	\N
0feb24dc-4b10-459d-bc4a-87c6e9b2aa73	35ce2d92-214f-4302-8fda-6b136bb35bd4	f00f66d70a52490cfee2362b84120f2110dc95ae13e863962851e2f0a9de0585dd1c44c3e25a92632401c5edaea1e14bc2c27832d397372b023900cf3430e016	2026-05-26 09:54:47.112	2026-05-19 09:54:47.113	2026-05-19 10:04:49.082
c25bd0ed-24f4-41e6-bdcf-89412fe39ed3	35ce2d92-214f-4302-8fda-6b136bb35bd4	aea76de36f9c7ffe24807cb1feaa0cb331dc340a3cb0847bb9ea7cb2a2f540209a094b16c5f8220b25da4cc72074324b10eecb2431e0acb995f03f922229382d	2026-05-26 10:04:49.091	2026-05-19 10:04:49.093	\N
a01bd849-2a1a-4464-ba78-27b7842f20a1	35ce2d92-214f-4302-8fda-6b136bb35bd4	80d6b4003e262ac988e6e000cc69f06cc70e7b84e920157d3004b566ba536450f25572a437456748293855d15f42e17aabb40f32560e1aebfb7aaf379890486f	2026-05-26 10:13:49.778	2026-05-19 10:13:49.778	\N
9f2098c8-33b6-4245-aab7-3966b6904183	35ce2d92-214f-4302-8fda-6b136bb35bd4	d891729b7d954cedab7e0b74f0c49ac1c0c259f185a40dbfc2ad46e5ff5ff33a75b35a0073c760166687e9efebef506598a6c79a403e26116cce28b6287ee95b	2026-05-26 10:19:38.856	2026-05-19 10:19:38.856	2026-05-19 10:29:40.105
f6a0e641-859a-46e6-8f50-66e6c936229b	35ce2d92-214f-4302-8fda-6b136bb35bd4	e306cd99d7ae86cd341b4df3dd45a6b8f7e095f99432f5e5c39e8fee58750f32082c23989b12fef82f804f937f4d703d92310ef057166a2dc6cf32705924bdbc	2026-05-26 10:29:40.121	2026-05-19 10:29:40.123	2026-05-19 10:39:41
d655460f-1b77-4adf-aab1-d7e6e468bdf4	35ce2d92-214f-4302-8fda-6b136bb35bd4	a3f727a46b096a1c577738ad466502aba5969d417fa8bee96b9420643ce18cc559ba2766a1ea655e272a1ca9954fc346c3f4eddb1223f2efadda1dd525f299e4	2026-05-26 10:39:41.011	2026-05-19 10:39:41.013	2026-05-19 10:49:41.128
7daa69f4-cab7-4a15-9dc2-5f0beed24917	35ce2d92-214f-4302-8fda-6b136bb35bd4	f177b550e1ef7889d9ff82d7ee8d9dd5f38b02b5cf84a0c08d43388e79d25828de84c9381966919592d8c3782eb577b985eeb4fa253479dbd61b204e017d787e	2026-05-26 10:49:41.136	2026-05-19 10:49:41.138	2026-05-19 10:59:42.139
cc402805-533b-4f62-b8a1-2b641b663f82	35ce2d92-214f-4302-8fda-6b136bb35bd4	8d6dc228b9ab776343a8757449e58a5e08fdfef708ce8d87ba7d847790a5c8632352392e26e873f3dd53ffb8a3d2fb1ba870cf5eac482418dafb64d8a5a4de6f	2026-05-26 10:59:42.153	2026-05-19 10:59:42.154	2026-05-19 11:09:45.238
7a66913b-29b7-442c-a3cf-5161d668cc14	35ce2d92-214f-4302-8fda-6b136bb35bd4	0e04158446e3f9dc259118ad401a7dfa7ff277d140683aeca0961aa48eda43b04728644e89be0335a27429f8cf8152f5f4a61cf3b8e17614e423bf93f5450053	2026-05-26 11:09:45.295	2026-05-19 11:09:45.298	2026-05-19 11:20:52.052
ca22cb2b-7527-4754-a611-51b82ea0d82b	35ce2d92-214f-4302-8fda-6b136bb35bd4	706168de32a3ad10b6fb0d7ef49082181a1607c686220a10f49e1a7a39f1a8ddd371a64ce25cdd4da51b49f8f897347e28285b2dccf9745dac5acb7a38f4fb2b	2026-05-26 11:20:52.216	2026-05-19 11:20:52.233	2026-05-19 11:31:46.872
0750829e-dabb-44e3-b9ca-d13bc7281888	35ce2d92-214f-4302-8fda-6b136bb35bd4	f2970a248cae2a2907cc197e81f7f5d9b999931ba5a59732a3966e48e2f8b4e14acca3d9aad91e118534d4c7ee6958a0282cfef066b951dfadde7a95db516d75	2026-05-26 11:31:46.919	2026-05-19 11:31:46.922	2026-05-19 11:42:28.986
0554d870-d265-4d35-8f32-605bd81d2310	35ce2d92-214f-4302-8fda-6b136bb35bd4	1662f1dc2d7f70653ec2088859306731f1daf0142aebd99274552509b7d7638c56fc168c78764d7cd878e65eb0167077445ca80fe6b8d1bbef57bf2ce28e1ad2	2026-05-26 11:42:29.012	2026-05-19 11:42:29.017	2026-05-19 11:53:29.051
3748aa6a-61dc-4ad7-b27e-0666b793249a	35ce2d92-214f-4302-8fda-6b136bb35bd4	00e65c0b9dbcec4163a263dfc625d13f71690a2967aaefd743e618ee887134fef6187407938ddeddbedddf3611e5fc91200ba584eae7419d8b79b6cac5989833	2026-05-26 11:53:29.065	2026-05-19 11:53:29.076	2026-05-19 12:03:29.146
f6d445f1-7dd0-4eed-8e1b-a42ca47d983e	35ce2d92-214f-4302-8fda-6b136bb35bd4	4e828ad67366d3dde1fdb8e9b598596ecc42a99e1589d3f447e3aadea81d08905d1c5de766dc7a47f99758e3727dccbf8e84cb9616837a42dc59c27dd2413e7f	2026-05-26 12:03:29.17	2026-05-19 12:03:29.174	2026-05-19 12:16:32.542
1d102f81-a1a8-4681-9b47-c926ba113949	35ce2d92-214f-4302-8fda-6b136bb35bd4	9d90be4e68fcf774ff6626396263c7786b2e952aa6f8ac1516c19d3c4d2b835dc4666ee55c39ec3dd45a7be8263e3b01f0a5d94df4dc9636a6b764d85d660b91	2026-05-26 12:19:25.562	2026-05-19 12:19:25.564	\N
5216daa1-5eed-438c-ad89-99af36ca4b6f	35ce2d92-214f-4302-8fda-6b136bb35bd4	26956516f25540c9a2889f6ed589a5845003cfbe80d706b938ea251dac312d03aafa4e83ab2776cd0ad850991719a7276340078c67f4d0418f76fd08943a3947	2026-05-26 12:16:32.58	2026-05-19 12:16:32.613	2026-05-19 12:27:11.97
1fbfd403-087e-4e98-bd6b-9299a020cdc5	35ce2d92-214f-4302-8fda-6b136bb35bd4	e6f2bf757bb5919b9ec9831170e1251a3f4bba1bebcd5deb74df87976b3b9c6b20137e20f65ce777c36bb198a2c651d907b0097f674e04b2729581436c06d041	2026-05-26 12:27:12.014	2026-05-19 12:27:12.032	2026-05-19 12:37:44.04
ce3bf1e0-dc6d-4b07-b734-186af520cab6	35ce2d92-214f-4302-8fda-6b136bb35bd4	b081429bef1739f4d659a86649aa9a8c25b184b014a9533c4654b2d1f41b3b053bb5d6a85d767fe0d974ea39c5dd9779549d73f53f7f71822707cc64c18706e5	2026-05-26 12:37:44.073	2026-05-19 12:37:44.083	2026-05-19 12:48:06.473
6cf4a526-4ce9-4aa3-993b-9bbbb92c60fa	35ce2d92-214f-4302-8fda-6b136bb35bd4	87382482ad3caf9cf2a5f6a5329e5f91412c9a95adc2720f3a988f4ec6d15a6c4dc73d35b466e80a395a7b009c7737a59be0164e2954e19b7b76ba7e2664318d	2026-05-26 12:48:06.492	2026-05-19 12:48:06.497	2026-05-19 12:59:04.455
07cace17-c52f-48e7-a2c7-5a40d9c16fb7	35ce2d92-214f-4302-8fda-6b136bb35bd4	438f547c21be26eb745a359542979ade1bd8d33fd45d524297750d30f3a01017616b79d2dae21d8e4f58e2579f177102c6e4ac14a56b175c9b28438de86692b2	2026-05-26 12:59:04.477	2026-05-19 12:59:04.48	2026-05-19 13:10:03.859
2040baf2-f6f4-403a-82dd-a1876a767516	35ce2d92-214f-4302-8fda-6b136bb35bd4	4d117ac0f5daa5e420d25ad5b3d953dd709ecbea37e181b1a6b848fca1129ed63511019bf9393d39a03227253344badb61d9f2dd31dc7e3a10d738618ba0557e	2026-05-26 13:10:03.879	2026-05-19 13:10:03.88	2026-05-19 13:20:03.956
9b4bd67a-f15f-468f-980a-d052f972f64b	35ce2d92-214f-4302-8fda-6b136bb35bd4	479871c872c3d59d3994500ba9d02c1209f02f9f43f4798ac6da08a60b3a611616864a88132ea8b5f4fffe73d9d85baeddbb7f3f9024b7edb9776db1ea6c66f9	2026-05-26 13:20:03.987	2026-05-19 13:20:03.99	2026-05-19 13:31:21.989
626c59de-dabf-4129-a377-4d5c7f6f1c01	35ce2d92-214f-4302-8fda-6b136bb35bd4	6834f63a51481f7b18c8191ce52753abbb002fbb876648550dbdfab1bd66bd70d4bf87ed72d7abc0e79bb02b2e17f99088e8c505468c3bb683e6835cb6b51817	2026-05-26 13:31:22.03	2026-05-19 13:31:22.036	2026-05-19 13:44:54.882
0a0254aa-a3d5-4257-8080-388b4d891482	35ce2d92-214f-4302-8fda-6b136bb35bd4	c9a1e980066f99780bdb267c48a02d3d176810e75c3fa381d4beab174d04a61fdef64678e1464d02807dacce772e42d00bce843a73636b7317c2695ed6de763f	2026-05-26 13:44:54.929	2026-05-19 13:44:54.938	\N
d8ebd4d1-eeae-4bbc-9997-19558b49a817	35ce2d92-214f-4302-8fda-6b136bb35bd4	e27035a5dfa4c1cec1eb88336f6cc89895dec0e64b2e3521e9320d0985d52d6a3f07979d5c97d5d3edc2a5c5030eb4b6dc13c2abbb349ec82208c8f11482f686	2026-05-26 14:13:07.787	2026-05-19 14:13:07.788	\N
f4cb686e-449f-4a2b-aa78-3b58fae03a55	35ce2d92-214f-4302-8fda-6b136bb35bd4	d7cd7d76ca65cd056fdfa08ac4694e939bc47f98ca2cb151d1948f95b2e4d60e71b3ffff0fe3676648f5f805cf0e276e58bc65302275814100b3ceca09d29e12	2026-05-26 14:29:18.493	2026-05-19 14:29:18.495	2026-05-19 14:39:19.815
d80825eb-9175-4112-a757-e2104a05306c	35ce2d92-214f-4302-8fda-6b136bb35bd4	397877af143cc9026371376df940dcf63cf3938635a7bfdf0c8aa49bfabb20e7770e28362b2e02ca81fe24dc8e5cd736647cf11a4d45b9dc9c3c2120aee540c7	2026-05-26 14:39:19.837	2026-05-19 14:39:19.839	2026-05-19 14:49:21.609
fe0232a9-887f-40d3-907f-4dc9601fbf81	35ce2d92-214f-4302-8fda-6b136bb35bd4	b3dca14b9cf944eae6639e52dbf57c7fd8fd362aeb702b0588a4cbd5387a05118fcadfdb4a6c953a2c30f04633e50486a782c74fac161e30732d65388f499007	2026-05-26 14:49:21.645	2026-05-19 14:49:21.648	2026-05-19 14:59:55.466
fc0c6c6d-6d4d-40f5-8239-2bbd11759545	35ce2d92-214f-4302-8fda-6b136bb35bd4	c8ff070706155ae47991e96092176cee818ec711b58097561d1b455bc40504ce17738ca1da89319db5af26d6d5ec41cb0e2b20264131d08e85f1cabf0d276401	2026-05-26 14:59:55.737	2026-05-19 14:59:55.765	2026-05-19 15:11:20.18
8dfcc14c-2f27-4448-8041-7109ed5f2a45	35ce2d92-214f-4302-8fda-6b136bb35bd4	6f829db86dd7de4d6c3704e6154fd629a38400de6e8cd96da1703c80343c16b495864c5f027e8baf8beee7194bd91956dbfdbf8d7a5ba4256785feb6eae06ef9	2026-05-26 15:11:20.774	2026-05-19 15:11:20.814	2026-05-19 15:21:52.804
0fc311f5-be06-41d0-b789-fe1ec350c4d6	35ce2d92-214f-4302-8fda-6b136bb35bd4	25df92b8ef49e30211a2045a51179a3730c23c89e28323a490b93bd116b10c48b296831f7c4e82debd1396a526a6f240e94ada90092899e186544601a2ae80fa	2026-05-26 15:21:52.838	2026-05-19 15:21:52.841	2026-05-19 15:32:49.547
f69a97ed-7dba-47de-84a2-06834ffe1070	35ce2d92-214f-4302-8fda-6b136bb35bd4	5fdf4c1fbf9f8c865300f13114c51a0d37ddd5a772d8b880010e7e442e759172ee9b57d680e9156c77f61ffbac32cb263de8057232bd840fa1ab8ff978272210	2026-05-26 15:32:49.563	2026-05-19 15:32:49.566	2026-05-19 15:43:57.645
a18a6b17-a7cc-4992-b94c-1239074b69bd	35ce2d92-214f-4302-8fda-6b136bb35bd4	f4a6e5aeb4887e5b8d4dd593aed7436c09cee34e39ca1dce36b67848dd2dfda75b9d970eb6d1581164b232a7e2ea5435949ca6f3a7b333dbd4c05d7d2c8e5d5d	2026-05-26 15:47:31.547	2026-05-19 15:47:31.548	\N
d3990cb3-9a89-4374-a8aa-360a66a97938	35ce2d92-214f-4302-8fda-6b136bb35bd4	6ab1a6c3bd1d7ea8c5c3c1f08d5d94a394029921054b3ff7df84929e02def25718c419d9c44c5e53b30b619d4bd228eb2c2a4a641becc487488228a9d39bb79b	2026-05-26 15:43:57.671	2026-05-19 15:43:57.72	2026-05-19 15:54:49.02
9665b33d-6aa4-4a04-b15b-d15a9e43f0f2	35ce2d92-214f-4302-8fda-6b136bb35bd4	16a67e5d7a2ea2e53e143e9cc5a13cdfcb51d2edd09eb36e17dd16253751fdd9bf23c7bc48e980f97bde41d13483bd881fc4086e4f3f7db3dbcccca97e44c563	2026-05-26 15:54:49.066	2026-05-19 15:54:49.069	2026-05-19 16:05:48.939
039318ac-275f-4572-a568-68fac7fac37e	35ce2d92-214f-4302-8fda-6b136bb35bd4	7ef0327731a6b0ce6e7356db6aa2151fb11678aed7b3f254549d9f7b0ae5ddf24782f24f980237c9ef2e075236865a393536da2869fb93ce11d7d085235871ce	2026-05-26 16:05:48.966	2026-05-19 16:05:48.967	2026-05-19 16:15:49.026
bf9fc155-d19e-4b5f-89dd-06c8b8cb3e83	35ce2d92-214f-4302-8fda-6b136bb35bd4	0408a755db6c76b545f1208cefa8052ace7ce9aff736e9009e25ca716eda51b53d1dca4b242a65ffce919f599d1da23c2661328ab48283a0546b60a16227f186	2026-05-26 16:15:49.067	2026-05-19 16:15:49.07	2026-05-19 16:25:52.188
61321206-8556-4c73-a1eb-ca7e0e27a547	35ce2d92-214f-4302-8fda-6b136bb35bd4	c3e29edf0b4623f229f4b462ccd153d4a43bab5194c9cd6663d87963625372079bf69d809853951abd8c43a7fc4b2415373ea54c43ef7eeac469cdbe31a49ed7	2026-05-26 16:29:28.523	2026-05-19 16:29:28.524	\N
d847fab0-bc12-4f84-8179-e184660a6cf2	35ce2d92-214f-4302-8fda-6b136bb35bd4	78178c5093a0f015da86b3d1fd94e78a107593ec37b1087d2b0011ce19868c6d18b4998098dc89c78877a539f3e99ea48cd28699ca7819c7068eb6cedba2a61e	2026-05-26 16:25:52.204	2026-05-19 16:25:52.209	2026-05-19 16:35:53.261
d67914f3-8712-4a96-9180-57f747c65ad8	35ce2d92-214f-4302-8fda-6b136bb35bd4	3b3fdea0e8ad72721211f48aecf96a53a85248d63cfbb9fe556bd0ddb2e083b2317807d10ef117ed4ab3f83972fff90cdb6b9ec24e6d432f1c22c507a6c32f43	2026-05-26 16:35:53.274	2026-05-19 16:35:53.276	2026-05-19 16:45:53.48
c4a40739-a22b-40ff-9b35-47cf37e1ec48	35ce2d92-214f-4302-8fda-6b136bb35bd4	409bd6a2d7242c75bf6ecf6adb6739c858f26510eb285f8e16b230ab84b9656fa7c84b5459e09a83a088c38eea1db245e161f39f4beda83ae2ac489a64c1bcaf	2026-05-26 16:45:53.496	2026-05-19 16:45:53.497	2026-05-19 16:55:53.518
b19e13ad-1c44-499d-a576-3d951ee6893b	35ce2d92-214f-4302-8fda-6b136bb35bd4	d14c4a7129aebe49a4281567da3b75d7774f390c56574673d884523c2a96312cb71050e2996b7bfc3517897c43a083cad7f0b805ec74989e3627d882de7ae462	2026-05-26 16:56:50.386	2026-05-19 16:56:50.387	\N
a0d971a0-a523-465e-be58-f5c9d5222280	35ce2d92-214f-4302-8fda-6b136bb35bd4	69b3fb7a3894071513ba513eb672bb4b46c2c643ba1e0c381e6838145e73f28b828cbdd1100350ee26c1d00936535e89c34785eb98f3ab2ac8ba19205d60af12	2026-05-26 16:55:53.533	2026-05-19 16:55:53.535	2026-05-19 17:05:54.009
e9006f01-badf-4653-b932-7c6c2ae79ad2	35ce2d92-214f-4302-8fda-6b136bb35bd4	da54076d3832a4f7bc090e7d72c1be7a20c2246e216f91410c325df4a8152d3eb570b239c2c56e090cb75f5b03ac06a7b48221684688af9eaf2f532be832ea07	2026-05-26 17:05:54.026	2026-05-19 17:05:54.028	2026-05-19 17:16:54.083
e80ff366-3d3b-4e07-96f4-ecba594d9753	35ce2d92-214f-4302-8fda-6b136bb35bd4	380538074d0038d548a1439092ff2fec49036a134867b9355dfba56ec89ee884bb3d9048b0b08f4ccb48cf70fbba970719e8da65639dd89728f484c8d24559bd	2026-05-26 17:16:54.095	2026-05-19 17:16:54.095	2026-05-19 17:26:57.455
059b7f5c-64d4-4065-a992-3d10ef9174a0	35ce2d92-214f-4302-8fda-6b136bb35bd4	be48d8d27458835d63d3dc54831598411a06b8c10c12d617a348319985f9f3bbf19f3f9a3fc0d5fc4449a09a522947b15921d97c692c332bb1b147de12dd2d5c	2026-05-26 17:30:58.871	2026-05-19 17:30:58.872	\N
918a7360-fef3-4e0c-850a-97d36b51a02a	35ce2d92-214f-4302-8fda-6b136bb35bd4	bc0cb5252bd66bce3522e3cf23cb3fb94b244cb8aec1cbf372d61f89ca8349a47069329ddbc839703c0f5ee3b8b0e1e7e2db6bb5a2da77c0bfa1019e40ec1991	2026-05-26 17:26:57.466	2026-05-19 17:26:57.47	2026-05-19 17:37:54.533
3658e85d-90cf-444c-86f7-8e6c8012ecea	35ce2d92-214f-4302-8fda-6b136bb35bd4	16c8f60f209b66a3c6a85bbf132f1d33da4209f778ad95c0e029bcefd81369d248d71b0667eeff4f318b81d8fb873369fbf8d0c8d45729b2b9e8377957a1635d	2026-05-26 17:37:54.543	2026-05-19 17:37:54.544	2026-05-19 17:47:54.655
c9f6cc4e-16fe-4a2d-9e5c-b3bb13c54a18	35ce2d92-214f-4302-8fda-6b136bb35bd4	eba739aa6ec2ee7be886fd0d908b17fbc1d23f7478c52db548a8e13dce93bdaf4b0834857a56209e78d594a1ad7da00eccc751d5a66fb8547207d64e47e62aaf	2026-05-26 17:47:54.68	2026-05-19 17:47:54.681	2026-05-19 17:57:56.613
0016d0e9-f2d0-401f-a932-9ff4baac22cc	35ce2d92-214f-4302-8fda-6b136bb35bd4	ea54037d49bcef9d32e383400e2ff507babf2f42947cf10a9439e54a7632481ba3981791e457d91bc498a48f0bc96bbe71bf16677e90027dc9fd9f4fc20a0e06	2026-05-26 17:57:56.622	2026-05-19 17:57:56.622	2026-05-19 18:07:57.111
2ca746f4-af92-4ca2-b37c-226c8f1b1410	35ce2d92-214f-4302-8fda-6b136bb35bd4	672daab0944e1e2e69466e1f8c2a5bd41eeebb97c45f348af9babafb3ca6193d15d35b173d0dfafa0de97a6ad257c6d45bd06baf90cc3435d42936599a952032	2026-05-26 18:07:57.123	2026-05-19 18:07:57.124	2026-05-19 18:24:20.914
5fc6ad78-ba9b-4841-98ed-10e51a245e67	35ce2d92-214f-4302-8fda-6b136bb35bd4	5b31602fb7af03884f11e4eb823fbc4e21ea641b85c541fea8f5b2f4c312d853c56adab06681c7645331c5da10ccd86e5d6c997027340a34410fc47eedd3bca1	2026-05-26 18:24:20.924	2026-05-19 18:24:20.925	2026-05-19 18:34:26.734
a59e8777-fd20-4b29-a306-be33478af778	35ce2d92-214f-4302-8fda-6b136bb35bd4	4834e3a2b63469e78a375050d43dd286741b2a5a9b06241d5ee6ac944605b963fbf0e00c5732508beed0d9f67ca9f01f2405ccece35c3da5a1d55ecce2b507b6	2026-05-26 18:34:26.747	2026-05-19 18:34:26.747	2026-05-19 18:44:49.469
81576fb8-31aa-4b7e-bcf6-89e18a3c3fda	35ce2d92-214f-4302-8fda-6b136bb35bd4	d1892337b2a79abb819156eb2b68b4ac758fdc498e1ef53f388ec59b8e5169c368ab1d2b7779ef64a57db6c76dab3bda0739f2ec43785beb473b01cb97273af4	2026-05-26 18:49:53.513	2026-05-19 18:49:53.515	\N
65b76db6-ae67-4f2d-9e33-0ec82f1ab548	35ce2d92-214f-4302-8fda-6b136bb35bd4	cb025c88eb20fa315e1abcd7d0ee14c7c4691b7e51f0ec5488c8fbb9608cc9aca7ec8fad49ded13f557c6167e7486fb88eb7ea30d30ebd713773bd512c293e83	2026-05-26 18:44:49.765	2026-05-19 18:44:49.793	2026-05-19 18:55:47.321
cf151ace-8dd4-4039-853b-b6bedbd4cfa7	35ce2d92-214f-4302-8fda-6b136bb35bd4	795fc8b2fb48e736b525548cbe38dc40c4a5c279ef5e94b8bffb79fd396e6f9fd93c5b1c2ef6adf225d5071005f8fd500286382a4ce462ede8d42903312f2d97	2026-05-26 18:55:47.335	2026-05-19 18:55:47.337	2026-05-19 19:11:17.651
84ae2e12-7aa1-4877-8745-25524da6111a	35ce2d92-214f-4302-8fda-6b136bb35bd4	bf234853eb8cb18c92c12891aea1167f73aca743f7ed7674352107eea6f7c8708eb49b491c1952e9a745029c675b1df83133be0a1b39b77119e21c2fda6ea616	2026-05-26 19:11:17.669	2026-05-19 19:11:17.67	2026-05-19 19:22:16.445
f0c5e6bf-477f-46ad-a98a-efdd099f679c	35ce2d92-214f-4302-8fda-6b136bb35bd4	db21951cdb48903cfadd2a3cc6b2a3d4bceaf8ab0c385903d727660568bea5dc0316caa8015fe897ea11cb4c316a6ef295ca6d934f0246c3de35555bfd0db806	2026-05-26 19:22:16.461	2026-05-19 19:22:16.463	2026-05-19 19:32:16.695
40305f3e-f172-41ed-8bf4-3ed66ef10f62	35ce2d92-214f-4302-8fda-6b136bb35bd4	5a8508ec2cf3d9ec7b1853659fedda3ec1f759f21b409d1d1a7a29a4a10be046c3400072ca77996f295b540c094f18a26816b6c81f4922b1fb15c851bc9f79b3	2026-05-26 19:32:16.719	2026-05-19 19:32:16.721	2026-05-19 19:42:47.259
c058bedd-1d52-4e62-9b76-45821233d5cd	35ce2d92-214f-4302-8fda-6b136bb35bd4	d1c08bdd7e36adc00a8a4fc772d6338eb8d6a2925c1cbb7e8ba5f93bb5bfa766dd06c26df938a4f656ae7f9a6b24017ced5e1860d9aa51aa3902e8b9ef51ba7f	2026-05-26 19:42:47.276	2026-05-19 19:42:47.279	2026-05-19 19:52:47.446
02662db6-c0b7-4212-9826-bd8d5d205e99	35ce2d92-214f-4302-8fda-6b136bb35bd4	33c48a8813d6f47ae1626ec69633bcbe09a75db6ba37e180e2d5a7d57d7be3a12b5667b8869289f20055ad2cfb5091724499691ed887c1d506086c6db78a4c3b	2026-05-26 19:52:47.469	2026-05-19 19:52:47.473	2026-05-19 20:02:47.886
1e9d0325-afb4-4a43-b7ce-0b5f9fff0a24	35ce2d92-214f-4302-8fda-6b136bb35bd4	2ede9c9e54e467262358a675007f838f8828d0ce350499a980197cb62b795a8eeb465131b6919d8015535df9e327779fe92752cf7e3e562a36f68e7d273ab521	2026-05-26 20:02:47.935	2026-05-19 20:02:47.94	2026-05-19 20:12:47.491
5ca76194-fe6a-439d-885b-e4793f67b77f	35ce2d92-214f-4302-8fda-6b136bb35bd4	c264263e2001ee7e6a69f629f5bd8389035518b9a992d8688b26d99fb1a204f2f954d2674b7b0b6791d2b5e57d9b5b99a3aa08a13f08cf2b8e6266a8505655e5	2026-05-26 20:12:47.504	2026-05-19 20:12:47.506	2026-05-19 20:22:47.574
07d5ef8b-9d48-43ff-9ffb-78195fad16ec	35ce2d92-214f-4302-8fda-6b136bb35bd4	761d07fe74965c89e5ddf8320d70b50286c24a98d4d5b229cf63174b755076a7c7339c83e371a3544d6f4a837dbac355c7665af5838765a6e0fd40c37184fcae	2026-05-26 20:25:00.427	2026-05-19 20:25:00.43	\N
87c891a5-0b59-4bd4-9bcd-2044a16b42e2	35ce2d92-214f-4302-8fda-6b136bb35bd4	e1648ba86a893c93eeac8d9f48ce6c5485eac14e35a2b875c305dc1a1a7ab7a3dd23ebf729e2dfbab9a10158c08d736083c7a0de269d4b132dfca6e87c3714b5	2026-05-26 20:22:47.601	2026-05-19 20:22:47.604	2026-05-19 20:33:32.935
57097df3-a450-48bc-83d9-27710cfc2b6c	35ce2d92-214f-4302-8fda-6b136bb35bd4	ce735fa5911a83ebd098bd0cefbccdb88962759e66be6ed027c2cedb1bf9bbef1064ecf99bdcc3d75ded3d0810c427442eea32c93663b5c6baa9f2e88dc2826a	2026-05-26 20:33:33.686	2026-05-19 20:33:33.711	2026-05-19 20:44:21.664
7b89cca6-8172-47f3-81b2-6ccbfd65b141	35ce2d92-214f-4302-8fda-6b136bb35bd4	0899c55f40a611c239ffd7ae81bfd5c4e82250c4efd17963436d98119fcb2bc19dd2f91c166d056df668a7fb7f84cf44d83e3dedf5a24c1c75551d65f53c030f	2026-05-26 20:44:21.693	2026-05-19 20:44:21.696	2026-05-19 20:54:21.551
758d4da9-0216-4e1b-b8b6-e5ae42a0b586	35ce2d92-214f-4302-8fda-6b136bb35bd4	05f2f51b216ab40e17b07f140df1dfb53a23a7ac0747f6f2826e71823e6c8df542d2410e6c8fcfe1dbdb549442884e9d693433dd54682d81d7f0f3483f6ea589	2026-05-26 20:54:21.589	2026-05-19 20:54:21.591	2026-05-19 21:04:37.417
6b6c45de-6c25-4519-be58-600adf9b01a3	35ce2d92-214f-4302-8fda-6b136bb35bd4	5bb3314f236a5275ae9a37f665cae2f997f7209f995730f107c544d184b6c8b12af99cba4b11957f76c20b0415c248945ea38be85e0cc7e2246cd57ec5c400d1	2026-05-26 21:04:37.445	2026-05-19 21:04:37.447	2026-05-19 21:15:35.773
7b331552-27fa-4f0e-bc92-2ca600bb99da	35ce2d92-214f-4302-8fda-6b136bb35bd4	0e8c9ece4e6c7ebf9d762b11593d8d7c42e6b93b4b2654c89502db1748b162f61f52d8c3629253d1b57fad14c1d1e5a5a2005adb848657ff02afaab4df91e7b0	2026-05-26 21:18:59.391	2026-05-19 21:18:59.395	\N
64864ae5-f885-402a-8e6e-62ed961e65c2	35ce2d92-214f-4302-8fda-6b136bb35bd4	c3a67933cfb862f78d5da969a4c7e33ab30571543133d0af3bd6824d21ff16b9f12f17592943b17bac7eae9afd0e41615d39b41ef4691e982372712781ffcaab	2026-05-26 21:15:35.783	2026-05-19 21:15:35.788	2026-05-19 21:25:36.84
b93d8643-2045-4726-a8c9-530af2794f51	35ce2d92-214f-4302-8fda-6b136bb35bd4	2bac66c7a85c3259831ab5389dcf330829ecfa310a30d135a967443d17b861eb8fa9dff9b28e02b3a7ba6b496d9b0899b2147ac07247d1dd6e47ac7828241450	2026-05-26 21:25:36.878	2026-05-19 21:25:36.884	2026-05-19 21:35:42.591
f604f61c-f4cf-40f6-a261-ead03ab0ba3c	35ce2d92-214f-4302-8fda-6b136bb35bd4	bc6bbbad9208c5fc79215de64c931e6a61f2e629ab656a442d508d5d0a6a35dba434f698fc29e591739b89fae09b0023141965403be8cdffdac2aaecc1abdfe7	2026-05-26 21:39:59.686	2026-05-19 21:39:59.687	\N
b7ab365d-a0ef-41b1-ba99-936ed60b9dea	35ce2d92-214f-4302-8fda-6b136bb35bd4	e77d01d5aab8c3217471cac0ba1487475bd820eaa60e9a46619f20a0794df8eade87df3fcb19d3b036294e13f1031b1a528d50c7dd54ab4fa6547e50631f1a39	2026-05-26 21:35:42.617	2026-05-19 21:35:42.62	2026-05-19 21:45:42.679
de257d27-9c5f-4e59-aeb8-914928451dcb	35ce2d92-214f-4302-8fda-6b136bb35bd4	f9922cc8875823d7508de01efab920cbfa52b1f82df8acac18a09dc07b985490abdf87d7cae0f039f242593320800a2d2e2f278bf778c376b91446d40835c1d2	2026-05-26 21:45:42.694	2026-05-19 21:45:42.696	2026-05-19 21:55:44.215
6c774fc6-8a9f-4c40-9479-0e04d978ed27	35ce2d92-214f-4302-8fda-6b136bb35bd4	2c8253493e3cc370bf2cbaebd2c00af49dc54b73cc964b13f7cb49b4dbc46e2933e69ef06f3bd64592359fe1218641bdb148c12f953ad3ef82949f15cd938014	2026-05-26 21:55:44.224	2026-05-19 21:55:44.235	2026-05-19 22:05:53.405
7ca9c809-3835-4514-9584-561fa07a545f	35ce2d92-214f-4302-8fda-6b136bb35bd4	0270c8fe855c9c4ecd3b103ca060abddad8474a93a3cab8899e8ce684965d7550ee84b86796b5e8a169c49d087666024f1cdd5710e7c8336d6f3c4b81b8655cb	2026-05-26 22:05:53.423	2026-05-19 22:05:53.427	2026-05-19 22:16:52.838
56d64a61-3d22-4a21-a996-b8b5e8ff0b1a	35ce2d92-214f-4302-8fda-6b136bb35bd4	6a437bc2617014bfa6814056d45f9a7e5fc4f7b2d1b91af9546f7f8cfba51f4fa89d89b5f4b039f7e3dfc81c5fcabbe6d44910aec8969ceafdfd81a64fbf7a7f	2026-05-26 22:16:52.856	2026-05-19 22:16:52.858	2026-05-19 22:27:01.251
aeab00fd-a44a-412f-9466-ef24542934c0	35ce2d92-214f-4302-8fda-6b136bb35bd4	93fc67c679cf9ad412df8da8cc1cb10b0ca060b3cbb1c692e6fcae773c39a78cda0fdc6b02997d5ea7965a6ef09704ddd9026998cf840634597a686a19cd4889	2026-05-26 22:27:01.262	2026-05-19 22:27:01.263	2026-05-19 22:37:01.457
80ac82f7-463d-45ac-981d-328f3e3917f6	35ce2d92-214f-4302-8fda-6b136bb35bd4	63c4a783a479f138582eb1885b185138fc9cf82f9438a4c15299bf5edd2dcc2cb5e6c194afa7f85b6d7b794f308f16981cc244109dfaa413aad42f8fd0f42c16	2026-05-26 22:37:01.476	2026-05-19 22:37:01.477	2026-05-19 22:47:18.657
a872933d-8703-428a-94ec-202d216873aa	35ce2d92-214f-4302-8fda-6b136bb35bd4	30217a5e20078eec4d09a38193aaaa67fe1a095617f2c8f9dba8d9441fc70083b1e93307faff7f0383dcfd561af23d733b8f6b2b073ff975d7432e1a26178af2	2026-05-26 22:47:19.193	2026-05-19 22:47:19.201	2026-05-19 22:57:34.336
214fddb2-1db0-417a-80e7-ebc39564d274	35ce2d92-214f-4302-8fda-6b136bb35bd4	f59399d407ad7ead512b15505dba8477f7065c420f4b95a15bd3dd5b8427ef62c186a5a99fdc0915167bc2e8b90027c58b6ec2c5641474826fedccbab4c2722c	2026-05-26 22:57:34.355	2026-05-19 22:57:34.359	2026-05-20 07:08:43.361
5e53bdfc-25f7-4b02-88fb-80d6b9125d4c	35ce2d92-214f-4302-8fda-6b136bb35bd4	ba0d68f3e3c3f29e55ff8f2517f2b28d947bd4213eb8718fc486fbf4b5dddd7bde415c4ab8170045f132992bcc685f54c5b9a3b862b1bafc1aeb905ff4c1ecb4	2026-05-27 07:08:43.418	2026-05-20 07:08:43.419	2026-05-20 07:19:32.249
ecee97a2-a8f3-4e76-afeb-6c0992d190ea	35ce2d92-214f-4302-8fda-6b136bb35bd4	d0a4d69a766fef37934d816710c590ea91fcaf6c8e1650b3934f4d8dc2eb81af3fbd02fbc46e8567a14e84f7e74a831432c958d2425d2ceaee0f614c262be47d	2026-05-27 07:19:32.262	2026-05-20 07:19:32.263	2026-05-20 07:29:32.783
ac4daf04-cd04-44fa-9195-db2d7ab89618	35ce2d92-214f-4302-8fda-6b136bb35bd4	891c847b540215ba485f567c46416f17d1a8fa6075b3f96139343b9be01f37935f4ba356224da087e813d5388ce7f98c3f1a9268ccc4bed7dcffa3c76311173d	2026-05-27 07:29:32.823	2026-05-20 07:29:32.831	2026-05-20 07:39:54.586
cf46bed1-fa84-4b3a-845f-59a6b8e09277	35ce2d92-214f-4302-8fda-6b136bb35bd4	dcffcef4eef2c6556ec9d9d4b330673ce361d87a6f809cb72b3cfe94c4a72e439de03a849fe356fa68d8adc9be0f854dc84ff3b0be379081c42d69ec76f15434	2026-05-27 07:39:54.622	2026-05-20 07:39:54.626	2026-05-20 07:50:45.363
ccbe00d3-be60-4977-a794-48b6bcaa6da8	35ce2d92-214f-4302-8fda-6b136bb35bd4	599fc9a78062f15611667f7414d4227945781934122d29b16f672e04ff6d25d339c953331beb18e107ce95b648616ba796d64e75ac11b086cbb4d026c2f166ac	2026-05-27 07:50:45.382	2026-05-20 07:50:45.384	\N
\.


ALTER TABLE public.refresh_tokens ENABLE TRIGGER ALL;

--
-- Data for Name: roles; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.roles DISABLE TRIGGER ALL;

COPY public.roles (id, tenant_id, name, description, permissions, is_system, created_at, updated_at) FROM stdin;
9ec7498f-322a-4503-8e28-4ce5ee33be23	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	Owner	Full access	{"*": ["*"]}	f	2026-05-18 14:30:02.397	2026-05-18 14:30:02.397
\.


ALTER TABLE public.roles ENABLE TRIGGER ALL;

--
-- Data for Name: scheduled_messages; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.scheduled_messages DISABLE TRIGGER ALL;

COPY public.scheduled_messages (id, tenant_id, conversation_id, channel, content, html_content, attachments, scheduled_for, status, created_by, created_at, sent_at, cancelled_at, failed_at, failure_reason, message_id, email_connection_id) FROM stdin;
\.


ALTER TABLE public.scheduled_messages ENABLE TRIGGER ALL;

--
-- Data for Name: security_quote_requests; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.security_quote_requests DISABLE TRIGGER ALL;

COPY public.security_quote_requests (id, tenant_id, conversation_id, message_id, source_text, client_name, client_email, client_phone, personnel_count, role_type, hours, start_date, end_date, location, notes, ai_model, ai_confidence, ai_raw_response, status, quote_id, created_by, created_at, updated_at, deal_id, rejection_reason) FROM stdin;
30e4e2d2-5f0c-4dd4-be32-940ce7979afa	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	dd2891a9-5940-4a20-8204-fdcb854c5aa2	\N	Hi Joseph, this is Sarah at Acme Events Co. (sarah@acmeevents.co.za, 011-555-0123). We need 6 armed guards for our annual gala at the Sandton Convention Centre on 12 June 2026, from 6pm to 2am. Please send through a quote at your earliest convenience.	Sarah / Acme Events Co.	sarah@acmeevents.co.za	011-555-0123	6	armed_guard	8	2026-06-12 18:00:00	2026-06-13 02:00:00	Sandton Convention Centre	\N	seed-data (no AI call)	0.95	{}	parsed	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 10:20:12.255	2026-05-19 10:20:12.255	\N	\N
ac840ea4-8ec0-4823-a1b3-f6ee9e6c2b61	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	10c1b550-49ff-4c4c-9dec-0c3b57a1747c	\N	Good afternoon. We're hosting a corporate function at Discovery HQ this weekend (29-31 May) and need two close protection officers for overnight cover Friday through Sunday morning. Grade A operators preferred. Please send a quote. — Reza Patel, Head of Security, Discovery Health (reza.patel@discoveryhealth.co.za)	Reza Patel / Discovery Health	reza.patel@discoveryhealth.co.za	\N	2	close_protection	12	2026-05-29 18:00:00	2026-05-31 06:00:00	Discovery HQ, Sandton	Weekend overnight cover; client requests Grade A operators only.	seed-data (no AI call)	0.88	{}	parsed	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 10:20:12.255	2026-05-19 10:20:12.255	\N	\N
4d31e7b0-1379-4bd0-a05f-9aacf18b9595	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	9de375ac-e888-4d9d-ba51-901b3f1787e2	\N	We require 4 unarmed guards on ongoing 12-hour shifts starting 20 May, perimeter cover at our Pretoria mission. Initial 30-day quote requested. Contact: M. van Heerden, mvanheerden@embassy.gov.	Ambassador van Heerden / Pretoria Embassy	mvanheerden@embassy.gov	\N	4	unarmed_guard	12	2026-05-20 06:00:00	2026-05-20 18:00:00	Pretoria	Ongoing 12-hour shifts; client expects a quote covering the first 30 days. Could escalate to longer-term retainer.	seed-data (no AI call)	0.82	{}	parsed	\N	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 10:20:12.255	2026-05-19 10:20:12.255	\N	\N
8793e7b6-4eec-4e82-b62a-c251212c4e9b	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	8711be8e-47b6-45f6-a2cf-502c711fc26c	\N	Confirming our VIP stay cover request for 8-10 June: 3 close protection officers, 24-hour rotating shifts, Presidential Suite floor. — Hilton Sandton Security	Hilton Sandton	security.manager@hilton-sandton.co.za	\N	3	close_protection	24	2026-06-08 12:00:00	2026-06-10 12:00:00	Hilton Sandton — Presidential Suite floor	VIP stay; 3 CPOs rotating 24-hour cover; existing Confirmed-stage deal in pipeline.	seed-data (no AI call)	0.92	{}	quoted	efcaad2b-4fe4-42e0-8a2a-7ce6abd6a715	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 10:20:12.255	2026-05-19 10:20:12.255	b5e73fd2-41be-4878-bf7d-133d074e7164	\N
c62700af-1dd2-44c2-a9d3-e9619d78f4e7	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	dd2891a9-5940-4a20-8204-fdcb854c5aa2	\N	Hi Joseph, this is Sarah at Acme Events Co. (sarah@acmeevents.co.za, 011-555-0123). We need 6 armed guards for our annual gala at the Sandton Convention Centre on 12 June 2026, from 6pm to 2am. Please send through a quote at your earliest convenience.	Sarah / Acme Events Co.	sarah@acmeevents.co.za	011-555-0123	6	armed_guard	8	2026-06-12 18:00:00	2026-06-13 02:00:00	Sandton Convention Centre	\N	claude-sonnet-4-20250514	0.95	{"hours": 8, "notes": null, "endDate": "2026-06-13T02:00:00Z", "location": "Sandton Convention Centre", "roleType": "armed_guard", "startDate": "2026-06-12T18:00:00Z", "clientName": "Sarah / Acme Events Co.", "confidence": 0.95, "clientEmail": "sarah@acmeevents.co.za", "clientPhone": "011-555-0123", "personnelCount": 6}	quoted	60642f2a-9f76-4be7-80ff-af15b772235e	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 08:35:00.372	2026-05-19 08:35:11.113	\N	\N
884a068c-da19-47d3-81ba-67d3ed48eaaa	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	dd2891a9-5940-4a20-8204-fdcb854c5aa2	\N	Hi Joseph, this is Sarah at Acme Events Co. (sarah@acmeevents.co.za, 011-555-0123). We need 6 armed guards for our annual gala at the Sandton Convention Centre on 12 June 2026, from 6pm to 2am. Please send through a quote at your earliest convenience.	Sarah / Acme Events Co.	sarah@acmeevents.co.za	011-555-0123	6	armed_guard	8	2026-06-12 18:00:00	2026-06-13 02:00:00	Sandton Convention Centre	\N	claude-sonnet-4-20250514	0.95	{"hours": 8, "notes": null, "endDate": "2026-06-13T02:00:00Z", "location": "Sandton Convention Centre", "roleType": "armed_guard", "startDate": "2026-06-12T18:00:00Z", "clientName": "Sarah / Acme Events Co.", "confidence": 0.95, "clientEmail": "sarah@acmeevents.co.za", "clientPhone": "011-555-0123", "personnelCount": 6}	quoted	5377d79e-9502-4d80-8e27-294ca99ec565	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 16:27:28.579	2026-05-19 16:27:37.979	\N	\N
f968a251-afc0-4a7d-b41f-979694594ac9	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	dd2891a9-5940-4a20-8204-fdcb854c5aa2	\N	Hi Joseph, this is Sarah at Acme Events Co. (sarah@acmeevents.co.za, 011-555-0123). We need 6 armed guards for our annual gala at the Sandton Convention Centre on 12 June 2026, from 6pm to 2am. Please send through a quote at your earliest convenience.	Sarah / Acme Events Co.	sarah@acmeevents.co.za	011-555-0123	6	armed_guard	8	2026-06-12 18:00:00	2026-06-13 02:00:00	Sandton Convention Centre	\N	claude-sonnet-4-20250514	0.95	{"hours": 8, "notes": null, "endDate": "2026-06-13T02:00:00Z", "location": "Sandton Convention Centre", "roleType": "armed_guard", "startDate": "2026-06-12T18:00:00Z", "clientName": "Sarah / Acme Events Co.", "confidence": 0.95, "clientEmail": "sarah@acmeevents.co.za", "clientPhone": "011-555-0123", "personnelCount": 6}	quoted	73b0ef14-1f99-4caa-8473-c38cc1717cb6	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-19 09:42:28.654	2026-05-19 09:42:36.322	\N	\N
c325b3da-547b-4c9f-b40d-d0b3e56cb11d	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	dd2891a9-5940-4a20-8204-fdcb854c5aa2	\N	Hi Joseph, this is Sarah at Acme Events Co. (sarah@acmeevents.co.za, 011-555-0123). We need 6 armed guards for our annual gala at the Sandton Convention Centre on 12 June 2026, from 6pm to 2am. Please send through a quote at your earliest convenience.	Sarah / Acme Events Co.	sarah@acmeevents.co.za	011-555-0123	6	armed_guard	8	2026-06-12 18:00:00	2026-06-13 02:00:00	Sandton Convention Centre	\N	claude-sonnet-4-20250514	0.95	{"hours": 8, "notes": null, "endDate": "2026-06-13T02:00:00Z", "location": "Sandton Convention Centre", "roleType": "armed_guard", "startDate": "2026-06-12T18:00:00Z", "clientName": "Sarah / Acme Events Co.", "confidence": 0.95, "clientEmail": "sarah@acmeevents.co.za", "clientPhone": "011-555-0123", "personnelCount": 6}	quoted	4107d6e3-e54d-4cd9-80de-182ead6de0fa	35ce2d92-214f-4302-8fda-6b136bb35bd4	2026-05-20 07:08:59.9	2026-05-20 07:09:06.408	\N	\N
\.


ALTER TABLE public.security_quote_requests ENABLE TRIGGER ALL;

--
-- Data for Name: sequences; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.sequences DISABLE TRIGGER ALL;

COPY public.sequences (id, tenant_id, name, status, settings, created_by, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.sequences ENABLE TRIGGER ALL;

--
-- Data for Name: sequence_enrollments; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.sequence_enrollments DISABLE TRIGGER ALL;

COPY public.sequence_enrollments (id, sequence_id, contact_id, status, current_step, enrolled_at, next_step_at, pause_reason, paused_at) FROM stdin;
\.


ALTER TABLE public.sequence_enrollments ENABLE TRIGGER ALL;

--
-- Data for Name: sequence_steps; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.sequence_steps DISABLE TRIGGER ALL;

COPY public.sequence_steps (id, sequence_id, type, "order", subject, content, wait_days, created_at, wait_hours, working_hours_only) FROM stdin;
\.


ALTER TABLE public.sequence_steps ENABLE TRIGGER ALL;

--
-- Data for Name: sequence_emails; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.sequence_emails DISABLE TRIGGER ALL;

COPY public.sequence_emails (id, tenant_id, sequence_id, step_id, enrollment_id, contact_id, message_id, thread_id, subject, to_email, from_email, scheduled_at, sent_at, delivered_at, opened_at, clicked_at, replied_at, bounced_at, failed_at, open_count, click_count, status, error_message, metadata, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.sequence_emails ENABLE TRIGGER ALL;

--
-- Data for Name: sessions; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.sessions DISABLE TRIGGER ALL;

COPY public.sessions (id, user_id, token, device_type, browser, os, ip_address, location, last_active_at, expires_at, revoked_at, created_at) FROM stdin;
2a1eb220-8d38-4d28-880a-59de72180204	35ce2d92-214f-4302-8fda-6b136bb35bd4	e6f4c70e0efca0aa80765e1f6b785e5fd0db073f64d63cc4e3bf3ff653ac4db5	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-18 12:31:13.084	2026-06-17 12:31:13.084	\N	2026-05-18 12:31:13.088
71d2b33d-a32d-4eb6-b05d-a2c0c541c834	35ce2d92-214f-4302-8fda-6b136bb35bd4	537f978be02bfb96d4182025ad4e2c2c5dd2fc45c5ea03180466ee606e8fa856	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-18 17:36:32.912	2026-06-17 17:36:32.911	\N	2026-05-18 17:36:32.914
1bdb6487-a6e9-4c5a-aa7f-919d89b0b557	35ce2d92-214f-4302-8fda-6b136bb35bd4	f12c19ac3f3c74248facc816def357b2b1b95501a796972bb996dcbc36dde0ad	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-18 17:52:07.144	2026-06-17 17:52:07.144	\N	2026-05-18 17:52:07.145
607b021e-ac3b-4c54-81c7-591ea0b49972	35ce2d92-214f-4302-8fda-6b136bb35bd4	00b7b9c6800b87ac05bdbb8094ab3f4ed2fe4f4ac0b9861218ea2d99e7993d63	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-18 18:03:07.626	2026-06-17 18:03:07.626	\N	2026-05-18 18:03:07.627
6b99ba03-e1f5-4497-8844-a1de412befc8	35ce2d92-214f-4302-8fda-6b136bb35bd4	8e068c0fa9d4f84a2ae650829be80ccae702ff15f107319e5ae2472b399af0a6	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-18 18:04:57.215	2026-06-17 18:04:57.215	\N	2026-05-18 18:04:57.215
b6c9c8f7-739d-44a0-a5cb-2f3dff39f6e6	35ce2d92-214f-4302-8fda-6b136bb35bd4	d0f06fa55ed85fa12e795282b83d1a88426ea96d900b823f664060a34e5bc048	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-18 18:18:00.731	2026-06-17 18:18:00.731	\N	2026-05-18 18:18:00.734
bd513bbe-4fae-46c3-aeeb-09cbe93e610b	35ce2d92-214f-4302-8fda-6b136bb35bd4	7ee270228340c3763d4070dd5c32af56bc578109fc6221bd966526cbe076de85	Desktop	Firefox	macOS	127.0.0.1	\N	2026-05-18 18:18:48.006	2026-06-17 18:18:48.006	\N	2026-05-18 18:18:48.007
7bf083b6-e38f-4161-ad87-ea222631ae6e	35ce2d92-214f-4302-8fda-6b136bb35bd4	b81eb6c4425d841d19fb0e7ab3cd1fcaeb320b9ce2968edd52e32f4800fb6672	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-18 18:29:32.482	2026-06-17 18:29:32.482	\N	2026-05-18 18:29:32.483
b3c7385d-bbad-4315-90eb-c2c83d869d8e	35ce2d92-214f-4302-8fda-6b136bb35bd4	0b84b95517cc51cc770364a48a2603ff93fb681415aa994c83c55761b96e9e4b	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-18 18:52:53.094	2026-06-17 18:52:53.093	\N	2026-05-18 18:52:53.095
3ec1f8a1-3c31-47ca-a375-fcc1ed08d345	35ce2d92-214f-4302-8fda-6b136bb35bd4	22293b63cf49cf3ef90f7d3d7ed98802217b26ddd06ab78a7461014aac2923d3	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-18 19:18:35.022	2026-06-17 19:18:35.021	\N	2026-05-18 19:18:35.024
856ccd23-ae8e-4000-867e-f15ff7b19958	35ce2d92-214f-4302-8fda-6b136bb35bd4	9d15178295fc5dc7dafb0f00c0755252838a406f409f35fc97aaf330ce728d06	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-18 19:51:59.696	2026-06-17 19:51:59.695	\N	2026-05-18 19:51:59.697
9dd19776-8fe5-4445-8a85-e5be15145dc8	35ce2d92-214f-4302-8fda-6b136bb35bd4	9ddc2dfbdfc6792846d2e1569d9dd23368d70467a064cba64e7594508c3a29f9	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-18 19:58:46.064	2026-06-17 19:58:46.064	\N	2026-05-18 19:58:46.066
2ef3ee89-fe5b-4e29-bef7-10cf38c5fdb1	35ce2d92-214f-4302-8fda-6b136bb35bd4	68a575400b77a4cf5942fd4eec8be360e172dced3fc427381b95105b8059f6fe	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-18 20:28:32.171	2026-06-17 20:28:32.171	\N	2026-05-18 20:28:32.173
dad71d60-3d29-4b90-bdda-f5fa55f4da7a	35ce2d92-214f-4302-8fda-6b136bb35bd4	5135a664ca2ac0477b81d1a053d83a1a2d5945400ae33513b55ab5349545282f	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-19 07:39:04.734	2026-06-18 07:39:04.734	\N	2026-05-19 07:39:04.735
80018fbf-bf55-4d31-9b4b-cd8c4f4e71ed	35ce2d92-214f-4302-8fda-6b136bb35bd4	8e77e0958a771ecb9e5429f1ef52688b100deb5a4ac6b4ff76f1250384ccd4b7	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-19 08:02:40.93	2026-06-18 08:02:40.93	\N	2026-05-19 08:02:40.931
632de153-f56f-49aa-9c09-d697cd7f9f42	35ce2d92-214f-4302-8fda-6b136bb35bd4	17f6b426e9703aeff48c3888c0da1ddbe2db3dbf5c4d776adb3c6fb77ff8ceeb	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-19 08:25:33	2026-06-18 08:25:33	\N	2026-05-19 08:25:33.001
7c1d9875-f4b7-45db-9024-528872d26975	35ce2d92-214f-4302-8fda-6b136bb35bd4	f0a5ff83120a0046b5dca5b4a2d29cb3907660cfac5bb60b354b1ebd037b0c51	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-19 08:41:19.533	2026-06-18 08:41:19.533	\N	2026-05-19 08:41:19.534
f99eb324-043b-4c57-9140-dd7d6c1899b1	35ce2d92-214f-4302-8fda-6b136bb35bd4	ca053d5c3f7d81a2e582428e0c346df31cbe84cff4781254e080d0c30488a817	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-19 08:41:41.686	2026-06-18 08:41:41.686	\N	2026-05-19 08:41:41.686
29db7148-0f0d-4d34-9046-351deaffed0a	35ce2d92-214f-4302-8fda-6b136bb35bd4	fa7ed97400e9a8cfe876b04157837e5d419ce033ac5b4134fbaa6edd3c5df5c4	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-19 08:58:04.521	2026-06-18 08:58:04.521	\N	2026-05-19 08:58:04.522
75b13cfb-cf5d-4498-abed-10c1538f0352	35ce2d92-214f-4302-8fda-6b136bb35bd4	5f27df21007dd470d7ecfbfb9f66feec6bb20890abf2bc9f930dc30bd554150f	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-19 08:59:09.444	2026-06-18 08:59:09.444	\N	2026-05-19 08:59:09.445
e679e393-ebd2-4750-9e3f-048a7cef7bcd	35ce2d92-214f-4302-8fda-6b136bb35bd4	ffb0932996d39e491daa8df3cfc3fa8ca2045ceeafbe53d57257928b5bf81fb2	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-19 09:00:22.553	2026-06-18 09:00:22.552	\N	2026-05-19 09:00:22.553
d0d5a535-6a26-41f7-a881-fd0173e9d0ba	35ce2d92-214f-4302-8fda-6b136bb35bd4	f95020b4eb1c0c9d84acc9170f03b5777068a3eb5d53000f187745ced6ea2023	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-19 09:01:29.075	2026-06-18 09:01:29.075	\N	2026-05-19 09:01:29.076
6c444676-cfe3-4f5d-b7ac-d99249cf168d	35ce2d92-214f-4302-8fda-6b136bb35bd4	6799f8693044ec27033c825816cc358e7280bb67584f6d90b461f5ddfc2fa709	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-19 09:03:25.32	2026-06-18 09:03:25.32	\N	2026-05-19 09:03:25.321
5cad123b-61d4-4e2c-b0eb-a885bc2e9b04	35ce2d92-214f-4302-8fda-6b136bb35bd4	4aa3c87a0fe8dd4a43db04566dcb5a6a6dfd708d78c9a37329c5fc49b3c5b8a1	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-19 09:37:15.76	2026-06-18 09:37:15.76	\N	2026-05-19 09:37:15.761
ebb3f822-7dca-4fb6-a90e-1d869d1489bf	35ce2d92-214f-4302-8fda-6b136bb35bd4	162a2fc0cd8b13cc5cfd8056bce70629024a43dd7382e436ab8f6862ad224d18	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-19 09:50:17.224	2026-06-18 09:50:17.223	\N	2026-05-19 09:50:17.224
e496f3ce-10ee-402f-964c-c10352d96b53	35ce2d92-214f-4302-8fda-6b136bb35bd4	8b1b0e64e3e5b6fd89d206a397a04f55f3b8dd93f0a36118bbca84d374e468aa	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-19 09:52:44.491	2026-06-18 09:52:44.491	\N	2026-05-19 09:52:44.492
894d34e3-78c1-4ee9-a3b3-3b8fc21a87d7	35ce2d92-214f-4302-8fda-6b136bb35bd4	e9951b12c52ca844eea7e5fcbb535679f1bc08d3051f4e16d3420c89742734f7	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-19 10:13:49.783	2026-06-18 10:13:49.783	\N	2026-05-19 10:13:49.783
e559fb17-837d-427d-b55a-b9431565a64c	35ce2d92-214f-4302-8fda-6b136bb35bd4	8cf1a0dfd417be467b42edd9931b20618e18913ee9ec996a26c427160d328ea7	Desktop	Firefox	macOS	127.0.0.1	\N	2026-05-19 10:19:38.859	2026-06-18 10:19:38.859	\N	2026-05-19 10:19:38.86
40ee9d21-156c-4337-bf67-88b933511143	35ce2d92-214f-4302-8fda-6b136bb35bd4	1da54f2df62d5be41c23bb586921958d89d5e9e1694d3709513d9ee16c8ac3bb	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-19 12:19:25.582	2026-06-18 12:19:25.581	\N	2026-05-19 12:19:25.586
1b329ba2-fb2b-4e4b-aea3-3548e5f4ab87	35ce2d92-214f-4302-8fda-6b136bb35bd4	c3ca45e248c1db92c5710d78af593e1e3a5a92db6dc0bbac5cf03652a3d0e206	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-19 14:13:07.793	2026-06-18 14:13:07.793	\N	2026-05-19 14:13:07.794
2a879758-0aa2-4c1c-bc53-5e34cf0ec6d7	35ce2d92-214f-4302-8fda-6b136bb35bd4	2cbd4cb0106ca4c0e54755c4b5a4032d165bddd8df1053ec727596d8edf27a91	Desktop	Firefox	macOS	127.0.0.1	\N	2026-05-19 14:29:18.503	2026-06-18 14:29:18.502	\N	2026-05-19 14:29:18.504
1d2502eb-94a7-47d5-93f1-8b539cc6d9a5	35ce2d92-214f-4302-8fda-6b136bb35bd4	623b5296b0c05f5516d6d532c8696fe2acc0b20bf7c68da6dd47692b92d4cf01	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-19 15:47:31.559	2026-06-18 15:47:31.559	\N	2026-05-19 15:47:31.56
70bea8f7-f851-4cd9-a376-35183dfa0361	35ce2d92-214f-4302-8fda-6b136bb35bd4	32704b8d3d0193febfd13a70e675f72e372342f08ea1201634676251ba7f555a	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-19 16:29:28.532	2026-06-18 16:29:28.532	\N	2026-05-19 16:29:28.532
85bfef1a-2f33-4aa6-be08-903c05d22b7d	35ce2d92-214f-4302-8fda-6b136bb35bd4	0dc487e76cbf700b0c50288f634270f670d2ae068ec9aba74d6998f195b57f41	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-19 16:56:50.401	2026-06-18 16:56:50.401	\N	2026-05-19 16:56:50.405
a721b1ce-e8fb-45a6-bf0a-1ddf8a858a5c	35ce2d92-214f-4302-8fda-6b136bb35bd4	7fb7d5c86982a7bee96c945c0b6391b74c5dddd7fc68dcfea6b71921b16659e3	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-19 17:30:58.876	2026-06-18 17:30:58.876	\N	2026-05-19 17:30:58.879
93b9e2e8-56cf-4ba9-9e92-a420bc3c9a59	35ce2d92-214f-4302-8fda-6b136bb35bd4	b3dd184fc399842644bc96f1e530bfa9b05c6e4831b5e11139f260b3a71a6da3	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-19 18:49:53.522	2026-06-18 18:49:53.522	\N	2026-05-19 18:49:53.524
a12a4745-1779-4cf5-82af-a322aa7c5614	35ce2d92-214f-4302-8fda-6b136bb35bd4	cfddbad8be5b095cd85ad33f41ba8e30b3b2de5ebf572c8d02450d4b54a05b00	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-19 20:25:00.441	2026-06-18 20:25:00.441	\N	2026-05-19 20:25:00.443
86e58048-5e5d-41a9-9932-be085f873198	35ce2d92-214f-4302-8fda-6b136bb35bd4	c45665540945df66655e59ec425bcb23e3dc09120c7c86567f31982b88518f26	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-19 21:18:59.4	2026-06-18 21:18:59.4	\N	2026-05-19 21:18:59.401
c5009c56-526d-4061-a836-76400b568039	35ce2d92-214f-4302-8fda-6b136bb35bd4	56f1db64597b9b7e1260b531dc7967f2dbba69ec49052ddb97d487ca473f2507	Desktop	Unknown	Unknown	127.0.0.1	\N	2026-05-19 21:39:59.7	2026-06-18 21:39:59.699	\N	2026-05-19 21:39:59.702
\.


ALTER TABLE public.sessions ENABLE TRIGGER ALL;

--
-- Data for Name: smart_group_membership_cache; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.smart_group_membership_cache DISABLE TRIGGER ALL;

COPY public.smart_group_membership_cache (id, group_id, contact_id, cached_at) FROM stdin;
\.


ALTER TABLE public.smart_group_membership_cache ENABLE TRIGGER ALL;

--
-- Data for Name: social_media_accounts; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.social_media_accounts DISABLE TRIGGER ALL;

COPY public.social_media_accounts (id, tenant_id, branch_id, platform, platform_id, platform_name, access_token, token_expiry, is_active, last_sync_at, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.social_media_accounts ENABLE TRIGGER ALL;

--
-- Data for Name: social_posts; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.social_posts DISABLE TRIGGER ALL;

COPY public.social_posts (id, tenant_id, account_id, platform, post_type, status, content, image_url, link_url, platform_post_id, platform_permalink, scheduled_at, published_at, likes_count, comments_count, shares_count, campaign_id, main_campaign_id, created_by, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.social_posts ENABLE TRIGGER ALL;

--
-- Data for Name: social_comments; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.social_comments DISABLE TRIGGER ALL;

COPY public.social_comments (id, tenant_id, account_id, post_id, platform, platform_comment_id, platform_post_id, parent_comment_id, author_id, author_name, content, sentiment, status, responded_at, responded_by, response_content, response_platform_id, platform_created_at, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.social_comments ENABLE TRIGGER ALL;

--
-- Data for Name: stock_counts; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.stock_counts DISABLE TRIGGER ALL;

COPY public.stock_counts (id, tenant_id, branch_id, count_number, count_type, status, part_types, bin_locations, items_counted, variances_found, variance_value, completed_at, completed_by, approved_at, approved_by, notes, created_by, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.stock_counts ENABLE TRIGGER ALL;

--
-- Data for Name: stock_count_items; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.stock_count_items DISABLE TRIGGER ALL;

COPY public.stock_count_items (id, stock_count_id, part_id, system_quantity, counted_quantity, variance, reason, counted_by, counted_at) FROM stdin;
\.


ALTER TABLE public.stock_count_items ENABLE TRIGGER ALL;

--
-- Data for Name: suppression_list; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.suppression_list DISABLE TRIGGER ALL;

COPY public.suppression_list (id, tenant_id, email, reason, source, contact_id, metadata, created_at, expires_at) FROM stdin;
\.


ALTER TABLE public.suppression_list ENABLE TRIGGER ALL;

--
-- Data for Name: team_channels; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.team_channels DISABLE TRIGGER ALL;

COPY public.team_channels (id, tenant_id, name, description, is_private, channel_type, branch_id, filter_rules, owner_id, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.team_channels ENABLE TRIGGER ALL;

--
-- Data for Name: team_channel_members; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.team_channel_members DISABLE TRIGGER ALL;

COPY public.team_channel_members (id, channel_id, user_id, role, notification_pref, joined_at, last_read_at) FROM stdin;
\.


ALTER TABLE public.team_channel_members ENABLE TRIGGER ALL;

--
-- Data for Name: team_channel_messages; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.team_channel_messages DISABLE TRIGGER ALL;

COPY public.team_channel_messages (id, channel_id, sender_id, content, attachments, created_at, updated_at, deleted_at, edited_at) FROM stdin;
\.


ALTER TABLE public.team_channel_messages ENABLE TRIGGER ALL;

--
-- Data for Name: tenant_billing_settings; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.tenant_billing_settings DISABLE TRIGGER ALL;

COPY public.tenant_billing_settings (id, tenant_id, vat_number, company_registration, tax_exempt, default_tax_rate, bank_name, bank_account_name, bank_account_number, bank_branch_code, bank_swift_code, default_payment_terms_days, default_invoice_notes, default_payment_instructions, invoice_number_prefix, invoice_number_format, invoice_number_padding, next_invoice_sequence, overdue_reminder_enabled, overdue_reminder_days, payfast_enabled, payfast_merchant_id, payfast_merchant_key, payfast_passphrase, payfast_sandbox, payfast_webhook_secret, native_payment_enabled, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.tenant_billing_settings ENABLE TRIGGER ALL;

--
-- Data for Name: tenant_users; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.tenant_users DISABLE TRIGGER ALL;

COPY public.tenant_users (id, tenant_id, user_id, role_id, is_owner, is_corporate, settings, created_at, invited_by) FROM stdin;
12eb8193-fdab-43c6-879b-d49f0b0c51ac	d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e	35ce2d92-214f-4302-8fda-6b136bb35bd4	9ec7498f-322a-4503-8e28-4ce5ee33be23	t	t	{}	2026-05-18 14:30:02.397	\N
\.


ALTER TABLE public.tenant_users ENABLE TRIGGER ALL;

--
-- Data for Name: test_drives; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.test_drives DISABLE TRIGGER ALL;

COPY public.test_drives (id, tenant_id, branch_id, vehicle_id, status, start_time, end_time, duration, timezone, contact_id, guest_name, guest_email, guest_phone, guest_notes, sales_rep_id, deal_id, internal_notes, outcome, cancel_token, reschedule_token, cancelled_at, cancelled_by, cancellation_reason, reminder_24h_sent_at, reminder_1h_sent_at, booked_via_public_link, assignment_source, license_number, license_code, license_expiry, license_doc_url, is_learner_license, indemnity_accepted, indemnity_accepted_at, indemnity_version, survey_responses, marketing_source, marketing_source_other, google_calendar_event_id, created_by, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.test_drives ENABLE TRIGGER ALL;

--
-- Data for Name: trade_in_activities; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.trade_in_activities DISABLE TRIGGER ALL;

COPY public.trade_in_activities (id, trade_in_id, tenant_id, type, description, metadata, user_id, user_name, created_at) FROM stdin;
\.


ALTER TABLE public.trade_in_activities ENABLE TRIGGER ALL;

--
-- Data for Name: trade_in_contacts; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.trade_in_contacts DISABLE TRIGGER ALL;

COPY public.trade_in_contacts (id, trade_in_id, contact_id, role, is_primary, created_at) FROM stdin;
\.


ALTER TABLE public.trade_in_contacts ENABLE TRIGGER ALL;

--
-- Data for Name: trade_in_media_items; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.trade_in_media_items DISABLE TRIGGER ALL;

COPY public.trade_in_media_items (id, trade_in_id, tenant_id, type, filename, url, thumbnail_url, mime_type, size, sort_order, is_primary, caption, alt_text, category, width, height, uploaded_by, created_at, deleted_at) FROM stdin;
\.


ALTER TABLE public.trade_in_media_items ENABLE TRIGGER ALL;

--
-- Data for Name: two_factor_auth; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.two_factor_auth DISABLE TRIGGER ALL;

COPY public.two_factor_auth (id, user_id, secret, verified, enabled_at, backup_codes, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.two_factor_auth ENABLE TRIGGER ALL;

--
-- Data for Name: user_availability; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.user_availability DISABLE TRIGGER ALL;

COPY public.user_availability (id, tenant_id, user_id, timezone, schedule, created_at, updated_at, default_buffer_before, default_buffer_after, default_min_notice, default_max_advance, brand_color, background_theme) FROM stdin;
\.


ALTER TABLE public.user_availability ENABLE TRIGGER ALL;

--
-- Data for Name: user_notification_preferences; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.user_notification_preferences DISABLE TRIGGER ALL;

COPY public.user_notification_preferences (id, user_id, tenant_id, email_enabled, in_app_enabled, deal_created, deal_stage_changed, deal_won, deal_lost, task_assigned, task_due_soon, task_overdue, task_completed, contact_created, contact_updated, team_member_joined, team_member_left, sequence_completed, sequence_error, sequence_reply, invoice_paid, invoice_overdue, quote_viewed, quote_accepted, quote_rejected, quote_expired, meeting_booked, meeting_cancelled, meeting_rescheduled, meeting_reminder, email_received, conversation_assigned, mention, daily_digest, weekly_digest, digest_time, digest_timezone, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.user_notification_preferences ENABLE TRIGGER ALL;

--
-- Data for Name: user_preferences; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.user_preferences DISABLE TRIGGER ALL;

COPY public.user_preferences (id, user_id, timezone, language, date_format, time_format, theme, font_size, density, reduced_motion, high_contrast, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.user_preferences ENABLE TRIGGER ALL;

--
-- Data for Name: vehicle_market_comparisons; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.vehicle_market_comparisons DISABLE TRIGGER ALL;

COPY public.vehicle_market_comparisons (id, tenant_id, vehicle_id, vehicle_price, market_average, market_median, market_low, market_high, listings_count, price_deviation, price_position, matched_listings, ai_analysis, ai_recommendation, suggested_price, ai_confidence, compared_at, valid_until, source_run_id) FROM stdin;
\.


ALTER TABLE public.vehicle_market_comparisons ENABLE TRIGGER ALL;

--
-- Data for Name: vehicle_media_items; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.vehicle_media_items DISABLE TRIGGER ALL;

COPY public.vehicle_media_items (id, vehicle_id, tenant_id, type, filename, url, thumbnail_url, mime_type, size, sort_order, is_primary, caption, alt_text, width, height, duration, uploaded_by, created_at, updated_at, deleted_at) FROM stdin;
\.


ALTER TABLE public.vehicle_media_items ENABLE TRIGGER ALL;

--
-- Data for Name: vehicle_quotes; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.vehicle_quotes DISABLE TRIGGER ALL;

COPY public.vehicle_quotes (id, quote_id, vehicle_id, tenant_id, branch_id, make, model, variant, year, color, vin, stock_number, vehicle_price, accessories_total, trade_in_allowance, discount_amount, discount_reason, trade_in_id, trade_in_make, trade_in_model, trade_in_year, trade_in_mileage, trade_in_settlement, finance_options, selected_finance_option, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.vehicle_quotes ENABLE TRIGGER ALL;

--
-- Data for Name: vehicle_quote_accessories; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.vehicle_quote_accessories DISABLE TRIGGER ALL;

COPY public.vehicle_quote_accessories (id, vehicle_quote_id, name, description, category, price, is_included, sort_order) FROM stdin;
\.


ALTER TABLE public.vehicle_quote_accessories ENABLE TRIGGER ALL;

--
-- Data for Name: vehicle_spotlights; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.vehicle_spotlights DISABLE TRIGGER ALL;

COPY public.vehicle_spotlights (id, tenant_id, vehicle_id, brand_id, status, requested_outputs, background_style, tone_style, generated_assets, total_cost, brand_score, download_url, expires_at, created_at, completed_at, created_by) FROM stdin;
\.


ALTER TABLE public.vehicle_spotlights ENABLE TRIGGER ALL;

--
-- Data for Name: zoom_connections; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.zoom_connections DISABLE TRIGGER ALL;

COPY public.zoom_connections (id, user_id, tenant_id, access_token, refresh_token, token_expires_at, zoom_user_id, email, status, last_error, created_at, updated_at) FROM stdin;
\.


ALTER TABLE public.zoom_connections ENABLE TRIGGER ALL;

--
-- PostgreSQL database dump complete
--

\unrestrict NTQ4lSQNdwMtJXTnZ1zPgOZzmYPQpckwTmCzcqUpCfePLm9FP6vs0VDce4neVrR

